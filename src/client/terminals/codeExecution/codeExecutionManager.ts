// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

'use strict';

import { inject, injectable } from 'inversify';
import { Disposable, EventEmitter, Terminal, Uri } from 'vscode';
import * as path from 'path';
import { ICommandManager, IDocumentManager, IWorkspaceService } from '../../common/application/types';
import { Commands } from '../../common/constants';
import '../../common/extensions';
import { IDisposableRegistry, IConfigurationService, Resource } from '../../common/types';
import { noop } from '../../common/utils/misc';
import { IInterpreterService } from '../../interpreter/contracts';
import { IServiceContainer } from '../../ioc/types';
import { traceError, traceVerbose } from '../../logging';
import { captureTelemetry, sendTelemetryEvent } from '../../telemetry';
import { EventName } from '../../telemetry/constants';
import { ICodeExecutionHelper, ICodeExecutionManager, ICodeExecutionService } from '../../terminals/types';
import {
    CreateEnvironmentCheckKind,
    triggerCreateEnvironmentCheckNonBlocking,
} from '../../pythonEnvironments/creation/createEnvironmentTrigger';
import { ReplType } from '../../repl/types';
import { runInDedicatedTerminal, runInTerminal, useEnvExtension } from '../../envExt/api.internal';
import { IRunConfigurationStorage, RunConfiguration } from './runConfig/types';

@injectable()
export class CodeExecutionManager implements ICodeExecutionManager {
    private eventEmitter: EventEmitter<string> = new EventEmitter<string>();
    constructor(
        @inject(ICommandManager) private commandManager: ICommandManager,
        @inject(IDocumentManager) private documentManager: IDocumentManager,
        @inject(IDisposableRegistry) private disposableRegistry: Disposable[],
        @inject(IConfigurationService) private readonly configSettings: IConfigurationService,
        @inject(IServiceContainer) private serviceContainer: IServiceContainer,
    ) {}

    public registerCommands() {
        [Commands.Exec_In_Terminal, Commands.Exec_In_Terminal_Icon, Commands.Exec_In_Separate_Terminal].forEach(
            (cmd) => {
                this.disposableRegistry.push(
                    this.commandManager.registerCommand(cmd as any, async (file: Resource) => {
                        traceVerbose(`Attempting to run Python file`, file?.fsPath);
                        const trigger = cmd === Commands.Exec_In_Terminal ? 'command' : 'icon';
                        const newTerminalPerFile = cmd === Commands.Exec_In_Separate_Terminal;

                        if (useEnvExtension()) {
                            try {
                                await this.executeUsingExtension(file, cmd === Commands.Exec_In_Separate_Terminal);
                            } catch (ex) {
                                traceError('Failed to execute file in terminal', ex);
                            }
                            sendTelemetryEvent(EventName.ENVIRONMENT_CHECK_TRIGGER, undefined, {
                                trigger: 'run-in-terminal',
                            });
                            sendTelemetryEvent(EventName.EXECUTION_CODE, undefined, {
                                scope: 'file',
                                trigger,
                                newTerminalPerFile,
                            });
                            return;
                        }

                        const interpreterService = this.serviceContainer.get<IInterpreterService>(IInterpreterService);
                        const interpreter = await interpreterService.getActiveInterpreter(file);
                        if (!interpreter) {
                            this.commandManager
                                .executeCommand(Commands.TriggerEnvironmentSelection, file)
                                .then(noop, noop);
                            return;
                        }
                        sendTelemetryEvent(EventName.ENVIRONMENT_CHECK_TRIGGER, undefined, {
                            trigger: 'run-in-terminal',
                        });
                        triggerCreateEnvironmentCheckNonBlocking(CreateEnvironmentCheckKind.File, file);

                        await this.executeFileInTerminal(file, trigger, {
                            newTerminalPerFile,
                        })
                            .then(() => {
                                if (this.shouldTerminalFocusOnStart(file))
                                    this.commandManager.executeCommand('workbench.action.terminal.focus');
                            })
                            .catch((ex) => traceError('Failed to execute file in terminal', ex));
                    }),
                );
            },
        );
        this.disposableRegistry.push(
            this.commandManager.registerCommand(Commands.Exec_Selection_In_Terminal as any, async (file: Resource) => {
                const interpreterService = this.serviceContainer.get<IInterpreterService>(IInterpreterService);
                const interpreter = await interpreterService.getActiveInterpreter(file);
                if (!interpreter) {
                    this.commandManager.executeCommand(Commands.TriggerEnvironmentSelection, file).then(noop, noop);
                    return;
                }
                sendTelemetryEvent(EventName.ENVIRONMENT_CHECK_TRIGGER, undefined, { trigger: 'run-selection' });
                triggerCreateEnvironmentCheckNonBlocking(CreateEnvironmentCheckKind.File, file);
                await this.executeSelectionInTerminal().then(() => {
                    if (this.shouldTerminalFocusOnStart(file))
                        this.commandManager.executeCommand('workbench.action.terminal.focus');
                });
            }),
        );
        this.disposableRegistry.push(
            this.commandManager.registerCommand(
                Commands.Exec_Selection_In_Django_Shell as any,
                async (file: Resource) => {
                    const interpreterService = this.serviceContainer.get<IInterpreterService>(IInterpreterService);
                    const interpreter = await interpreterService.getActiveInterpreter(file);
                    if (!interpreter) {
                        this.commandManager.executeCommand(Commands.TriggerEnvironmentSelection, file).then(noop, noop);
                        return;
                    }
                    sendTelemetryEvent(EventName.ENVIRONMENT_CHECK_TRIGGER, undefined, { trigger: 'run-selection' });
                    triggerCreateEnvironmentCheckNonBlocking(CreateEnvironmentCheckKind.File, file);
                    await this.executeSelectionInDjangoShell().then(() => {
                        if (this.shouldTerminalFocusOnStart(file))
                            this.commandManager.executeCommand('workbench.action.terminal.focus');
                    });
                },
            ),
        );
    }

    private async executeUsingExtension(file: Resource, dedicated: boolean): Promise<void> {
        const codeExecutionHelper = this.serviceContainer.get<ICodeExecutionHelper>(ICodeExecutionHelper);
        file = file instanceof Uri ? file : undefined;
        let fileToExecute = file ? file : await codeExecutionHelper.getFileToExecute();
        if (!fileToExecute) {
            return;
        }

        const fileAfterSave = await codeExecutionHelper.saveFileIfDirty(fileToExecute);
        if (fileAfterSave) {
            fileToExecute = fileAfterSave;
        }

        // 尝试获取已有的运行配置（不自动创建）
        const workspaceService = this.serviceContainer.get<IWorkspaceService>(IWorkspaceService);
        const workspaceFolder = workspaceService.getWorkspaceFolder(fileToExecute);
        let config: RunConfiguration | undefined;
        if (workspaceFolder) {
            const storage = this.serviceContainer.get<IRunConfigurationStorage>(IRunConfigurationStorage);
            config = await storage.getConfigForScript(workspaceFolder.uri, fileToExecute.fsPath);
        }

        // 如果有已存在的配置，使用配置执行
        if (config) {
            await this.applyRunConfiguration(fileToExecute, config, dedicated);
            return;
        }

        // 否则使用默认行为
        // Check on setting terminal.executeInFileDir
        const pythonSettings = this.configSettings.getSettings(file);
        let cwd = pythonSettings.terminal.executeInFileDir ? path.dirname(fileToExecute.fsPath) : undefined;

        // Check on setting terminal.launchArgs
        const launchArgs = pythonSettings.terminal.launchArgs;
        const totalArgs = [...launchArgs, fileToExecute.fsPath.fileToCommandArgumentForPythonExt()];

        const show = this.shouldTerminalFocusOnStart(fileToExecute);
        let terminal: Terminal | undefined;
        if (dedicated) {
            terminal = await runInDedicatedTerminal(fileToExecute, totalArgs, cwd, show);
        } else {
            terminal = await runInTerminal(fileToExecute, totalArgs, cwd, show);
        }

        if (terminal) {
            terminal.show();
        }
    }

    private async executeFileInTerminal(
        file: Resource,
        trigger: 'command' | 'icon',
        options?: { newTerminalPerFile: boolean },
    ): Promise<void> {
        sendTelemetryEvent(EventName.EXECUTION_CODE, undefined, {
            scope: 'file',
            trigger,
            newTerminalPerFile: options?.newTerminalPerFile,
        });
        const codeExecutionHelper = this.serviceContainer.get<ICodeExecutionHelper>(ICodeExecutionHelper);
        file = file instanceof Uri ? file : undefined;
        let fileToExecute = file ? file : await codeExecutionHelper.getFileToExecute();
        if (!fileToExecute) {
            return;
        }
        const fileAfterSave = await codeExecutionHelper.saveFileIfDirty(fileToExecute);
        if (fileAfterSave) {
            fileToExecute = fileAfterSave;
        }

        const executionService = this.serviceContainer.get<ICodeExecutionService>(ICodeExecutionService, 'standard');
        await executionService.executeFile(fileToExecute, options);
    }

    @captureTelemetry(EventName.EXECUTION_CODE, { scope: 'selection' }, false)
    private async executeSelectionInTerminal(): Promise<void> {
        const executionService = this.serviceContainer.get<ICodeExecutionService>(ICodeExecutionService, 'standard');

        await this.executeSelection(executionService);
    }

    @captureTelemetry(EventName.EXECUTION_DJANGO, { scope: 'selection' }, false)
    private async executeSelectionInDjangoShell(): Promise<void> {
        const executionService = this.serviceContainer.get<ICodeExecutionService>(ICodeExecutionService, 'djangoShell');
        await this.executeSelection(executionService);
    }

    private async executeSelection(executionService: ICodeExecutionService): Promise<void> {
        const activeEditor = this.documentManager.activeTextEditor;
        if (!activeEditor) {
            return;
        }
        const codeExecutionHelper = this.serviceContainer.get<ICodeExecutionHelper>(ICodeExecutionHelper);
        const codeToExecute = await codeExecutionHelper.getSelectedTextToExecute(activeEditor);
        let wholeFileContent = '';
        if (activeEditor && activeEditor.document) {
            wholeFileContent = activeEditor.document.getText();
        }
        const normalizedCode = await codeExecutionHelper.normalizeLines(
            codeToExecute!,
            ReplType.terminal,
            wholeFileContent,
        );
        if (!normalizedCode || normalizedCode.trim().length === 0) {
            return;
        }

        try {
            this.eventEmitter.fire(normalizedCode);
        } catch {
            // Ignore any errors that occur for firing this event. It's only used
            // for telemetry
            noop();
        }

        await executionService.execute(normalizedCode, activeEditor.document.uri);
    }

    private shouldTerminalFocusOnStart(uri: Uri | undefined): boolean {
        return this.configSettings.getSettings(uri)?.terminal.focusAfterLaunch;
    }

    /**
     * 应用运行配置到执行过程
     */
    private async applyRunConfiguration(
        file: Uri,
        config: RunConfiguration,
        dedicated: boolean,
    ): Promise<void> {
        const workspaceService = this.serviceContainer.get<IWorkspaceService>(IWorkspaceService);
        const workspaceFolder = workspaceService.getWorkspaceFolder(file);

        // 解析配置中的变量
        const resolvedConfig = this.resolveConfigVariables(config, workspaceFolder?.uri);

        // 构建执行参数：文件路径在前，脚本参数在后
        // runInTerminal 的 args 格式为: [解释器参数..., 文件路径, 脚本参数...]
        const args = [file.fsPath.fileToCommandArgumentForPythonExt(), ...(resolvedConfig.args || [])];
        const cwd = resolvedConfig.cwd || path.dirname(file.fsPath);

        // TODO: 环境变量支持需要通过其他方式实现
        // 当前 runInTerminal 和 runInDedicatedTerminal 不支持直接传递环境变量
        // 可能需要通过终端配置或其他机制来应用环境变量

        const show = this.shouldTerminalFocusOnStart(file);
        let terminal: Terminal | undefined;

        if (dedicated) {
            terminal = await runInDedicatedTerminal(file, args, cwd, show);
        } else {
            terminal = await runInTerminal(file, args, cwd, show);
        }

        if (terminal) {
            terminal.show();
        }
    }

    /**
     * 解析配置中的 VS Code 变量
     */
    private resolveConfigVariables(config: RunConfiguration, workspaceFolder?: Uri): RunConfiguration {
        const resolved = { ...config };
        const wsFolder = workspaceFolder?.fsPath || '';

        // 解析 ${workspaceFolder} 变量
        if (resolved.program) {
            resolved.program = resolved.program.replace(/\$\{workspaceFolder\}/g, wsFolder);
        }
        if (resolved.cwd) {
            resolved.cwd = resolved.cwd.replace(/\$\{workspaceFolder\}/g, wsFolder);
        }
        if (resolved.pythonPath) {
            resolved.pythonPath = resolved.pythonPath.replace(/\$\{workspaceFolder\}/g, wsFolder);
        }
        if (resolved.envFile) {
            resolved.envFile = resolved.envFile.replace(/\$\{workspaceFolder\}/g, wsFolder);
        }

        // 解析 args 中的变量
        if (resolved.args) {
            resolved.args = resolved.args.map((arg) => arg.replace(/\$\{workspaceFolder\}/g, wsFolder));
        }

        return resolved;
    }
}
