// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { inject, injectable } from 'inversify';
import * as path from 'path';
import { Disposable, Uri } from 'vscode';
import { ICommandManager, IDocumentManager, IApplicationShell, IWorkspaceService } from '../../../common/application/types';
import { Commands } from '../../../common/constants';
import { IDisposableRegistry } from '../../../common/types';
import { IExtensionSingleActivationService } from '../../../activation/types';
import { IRunConfigurationService } from './types';

/**
 * 运行配置命令注册
 * 提供创建和编辑运行配置的命令
 */
@injectable()
export class RunConfigurationCommands implements IExtensionSingleActivationService {
    public readonly supportedWorkspaceTypes = { untrustedWorkspace: false, virtualWorkspace: false };

    constructor(
        @inject(ICommandManager) private readonly commandManager: ICommandManager,
        @inject(IRunConfigurationService) private readonly runConfigService: IRunConfigurationService,
        @inject(IDocumentManager) private readonly documentManager: IDocumentManager,
        @inject(IApplicationShell) private readonly appShell: IApplicationShell,
        @inject(IWorkspaceService) private readonly workspace: IWorkspaceService,
        @inject(IDisposableRegistry) private readonly disposableRegistry: Disposable[],
    ) {}

    async activate(): Promise<void> {
        // 注册创建运行配置命令
        this.disposableRegistry.push(
            this.commandManager.registerCommand(Commands.Create_Run_Configuration, async (uri?: Uri) => {
                const fileUri = uri || this.documentManager.activeTextEditor?.document.uri;
                if (!fileUri || !fileUri.fsPath.endsWith('.py')) {
                    this.appShell.showErrorMessage('请选择一个 Python 文件');
                    return;
                }

                await this.runConfigService.getOrCreateConfig(fileUri, {
                    forceCreate: true,
                    promptOnConflict: true,
                });
            }),
        );

        // 注册编辑运行配置命令
        this.disposableRegistry.push(
            this.commandManager.registerCommand(Commands.Edit_Run_Configuration, async (uri?: Uri) => {
                const fileUri = uri || this.documentManager.activeTextEditor?.document.uri;
                if (!fileUri) {
                    this.appShell.showErrorMessage('请打开一个 Python 文件');
                    return;
                }

                const workspaceFolder = this.workspace.getWorkspaceFolder(fileUri);
                if (!workspaceFolder) {
                    this.appShell.showErrorMessage('当前文件不在工作区中');
                    return;
                }

                const configPath = path.join(workspaceFolder.uri.fsPath, '.vscode', 'python-run-configs.json');
                const configUri = Uri.file(configPath);
                await this.commandManager.executeCommand('vscode.open', configUri);
            }),
        );
    }
}
