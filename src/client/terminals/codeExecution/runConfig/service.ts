// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { inject, injectable } from 'inversify';
import * as path from 'path';
import { Uri } from 'vscode';
import { IApplicationShell } from '../../../common/application/types';
import { IWorkspaceService } from '../../../common/application/types';
import { traceError } from '../../../logging';
import {
    IRunConfigurationService,
    IRunConfigurationStorage,
    IRunConfigurationGenerator,
    RunConfiguration,
} from './types';

/**
 * 运行配置服务实现
 * 协调配置的获取、创建和应用
 */
@injectable()
export class RunConfigurationService implements IRunConfigurationService {
    constructor(
        @inject(IRunConfigurationStorage) private readonly storage: IRunConfigurationStorage,
        @inject(IRunConfigurationGenerator) private readonly generator: IRunConfigurationGenerator,
        @inject(IApplicationShell) private readonly appShell: IApplicationShell,
        @inject(IWorkspaceService) private readonly workspace: IWorkspaceService,
    ) {}

    /**
     * 获取或创建脚本的运行配置
     */
    async getOrCreateConfig(
        scriptUri: Uri,
        options?: { forceCreate?: boolean; promptOnConflict?: boolean },
    ): Promise<RunConfiguration | undefined> {
        const workspaceFolder = this.workspace.getWorkspaceFolder(scriptUri);
        if (!workspaceFolder) {
            traceError('No workspace folder found for script', scriptUri.fsPath);
            return undefined;
        }

        const hasExisting = await this.storage.hasConfig(workspaceFolder.uri, scriptUri.fsPath);

        // 如果已存在配置且不强制创建，直接返回
        if (hasExisting && !options?.forceCreate) {
            return await this.storage.getConfigForScript(workspaceFolder.uri, scriptUri.fsPath);
        }

        // 如果已存在配置且需要提示
        if (hasExisting && options?.promptOnConflict) {
            const choice = await this.appShell.showWarningMessage(
                `运行配置已存在于 ${path.basename(scriptUri.fsPath)}。是否覆盖？`,
                '覆盖',
                '保留现有配置',
                '取消',
            );

            if (choice === '保留现有配置') {
                return await this.storage.getConfigForScript(workspaceFolder.uri, scriptUri.fsPath);
            } else if (choice !== '覆盖') {
                // 用户点击了"取消"或关闭了对话框（undefined），都视为取消
                return undefined;
            }
            // choice === '覆盖' 继续执行
        }

        // 生成新配置
        const newConfig = await this.generator.generateDefaultConfig(scriptUri, workspaceFolder.uri);
        await this.storage.setConfigForScript(workspaceFolder.uri, scriptUri.fsPath, newConfig);

        // 显示通知
        this.appShell.showInformationMessage(`已为 ${path.basename(scriptUri.fsPath)} 创建运行配置`);

        return newConfig;
    }

    /**
     * 将配置应用到执行过程
     * 这个方法将在 CodeExecutionManager 中被调用
     */
    async applyConfigToExecution(_scriptUri: Uri, _config: RunConfiguration): Promise<void> {
        // 这个方法的具体实现将在 CodeExecutionManager 中完成
        // 这里只是接口定义
    }
}
