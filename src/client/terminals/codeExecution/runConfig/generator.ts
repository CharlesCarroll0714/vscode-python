// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { inject, injectable } from 'inversify';
import * as path from 'path';
import { Uri } from 'vscode';
import { IInterpreterService } from '../../../interpreter/contracts';
import { IRunConfigurationGenerator, RunConfiguration } from './types';

/**
 * 配置生成器实现
 * 负责为 Python 脚本生成默认的运行配置
 */
@injectable()
export class RunConfigurationGenerator implements IRunConfigurationGenerator {
    constructor(@inject(IInterpreterService) private readonly interpreterService: IInterpreterService) {}

    /**
     * 为脚本生成默认配置
     */
    async generateDefaultConfig(scriptUri: Uri, workspaceFolder: Uri): Promise<RunConfiguration> {
        const interpreter = await this.interpreterService.getActiveInterpreter(scriptUri);

        const scriptName = path.basename(scriptUri.fsPath);
        const relativePath = path.relative(workspaceFolder.fsPath, scriptUri.fsPath);

        // 生成默认配置
        const config: RunConfiguration = {
            name: `Run ${scriptName}`,
            program: `\${workspaceFolder}/${relativePath.replace(/\\/g, '/')}`,
            args: [],
            env: {},
            cwd: '${workspaceFolder}',
            console: 'integratedTerminal',
            justMyCode: true,
            redirectOutput: true,
        };

        // 如果有活动的解释器，添加解释器路径
        if (interpreter?.path) {
            config.pythonPath = interpreter.path;
        }

        return config;
    }
}
