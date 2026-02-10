// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { inject, injectable } from 'inversify';
import * as path from 'path';
import { Uri } from 'vscode';
import { IFileSystem } from '../../../common/platform/types';
import { traceError } from '../../../logging';
import { IRunConfigurationStorage, RunConfiguration, RunConfigurationFile } from './types';

/**
 * 配置存储服务实现
 * 负责读写 .vscode/python-run-configs.json 文件
 */
@injectable()
export class RunConfigurationStorage implements IRunConfigurationStorage {
    private cache = new Map<string, RunConfigurationFile>();

    constructor(@inject(IFileSystem) private readonly fs: IFileSystem) {}

    /**
     * 获取配置文件路径
     */
    private getConfigFilePath(workspaceFolder: Uri): string {
        return path.join(workspaceFolder.fsPath, '.vscode', 'python-run-configs.json');
    }

    /**
     * 规范化脚本路径
     * 转换为相对于工作区根目录的路径，使用正斜杠
     */
    private normalizeScriptPath(workspaceFolder: Uri, scriptPath: string): string {
        const relativePath = path.relative(workspaceFolder.fsPath, scriptPath);
        return relativePath.replace(/\\/g, '/');
    }

    /**
     * 加载配置文件
     */
    async load(workspaceFolder: Uri): Promise<RunConfigurationFile | undefined> {
        const cacheKey = workspaceFolder.fsPath;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }

        const configPath = this.getConfigFilePath(workspaceFolder);
        if (!(await this.fs.fileExists(configPath))) {
            return undefined;
        }

        try {
            const content = await this.fs.readFile(configPath);
            const config = JSON.parse(content) as RunConfigurationFile;
            this.cache.set(cacheKey, config);
            return config;
        } catch (error) {
            traceError('Failed to load run configuration file', error);
            return undefined;
        }
    }

    /**
     * 保存配置文件
     */
    async save(workspaceFolder: Uri, config: RunConfigurationFile): Promise<void> {
        const configPath = this.getConfigFilePath(workspaceFolder);
        const vscodeDirPath = path.dirname(configPath);

        // 确保 .vscode 目录存在
        if (!(await this.fs.directoryExists(vscodeDirPath))) {
            await this.fs.createDirectory(vscodeDirPath);
        }

        const content = JSON.stringify(config, null, 2);
        await this.fs.writeFile(configPath, content);
        this.cache.set(workspaceFolder.fsPath, config);
    }

    /**
     * 获取指定脚本的配置
     */
    async getConfigForScript(workspaceFolder: Uri, scriptPath: string): Promise<RunConfiguration | undefined> {
        const config = await this.load(workspaceFolder);
        if (!config) {
            return undefined;
        }

        const normalizedPath = this.normalizeScriptPath(workspaceFolder, scriptPath);
        return config.configurations[normalizedPath];
    }

    /**
     * 设置指定脚本的配置
     */
    async setConfigForScript(
        workspaceFolder: Uri,
        scriptPath: string,
        runConfig: RunConfiguration,
    ): Promise<void> {
        let config = await this.load(workspaceFolder);
        if (!config) {
            config = { version: '1.0.0', configurations: {} };
        }

        const normalizedPath = this.normalizeScriptPath(workspaceFolder, scriptPath);
        config.configurations[normalizedPath] = runConfig;
        await this.save(workspaceFolder, config);
    }

    /**
     * 检查脚本是否已有配置
     */
    async hasConfig(workspaceFolder: Uri, scriptPath: string): Promise<boolean> {
        const config = await this.getConfigForScript(workspaceFolder, scriptPath);
        return config !== undefined;
    }
}
