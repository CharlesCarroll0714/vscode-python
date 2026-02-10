// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { Uri } from 'vscode';

export const IRunConfigurationService = Symbol('IRunConfigurationService');
export const IRunConfigurationStorage = Symbol('IRunConfigurationStorage');
export const IRunConfigurationGenerator = Symbol('IRunConfigurationGenerator');

/**
 * 单个脚本的运行配置
 * 支持所有 launch.json 中的配置项
 */
export interface RunConfiguration {
    /** 配置名称 */
    name?: string;
    /** 程序路径 */
    program: string;
    /** 命令行参数 */
    args?: string[];
    /** 环境变量 */
    env?: { [key: string]: string };
    /** 环境变量文件路径 */
    envFile?: string;
    /** 工作目录 */
    cwd?: string;
    /** 控制台类型 */
    console?: 'integratedTerminal' | 'externalTerminal' | 'internalConsole';
    /** Python 解释器路径 */
    pythonPath?: string;
    /** 用途标记 */
    purpose?: string[];
    /** Django 调试支持 */
    django?: boolean;
    /** Jinja 模板调试支持 */
    jinja?: boolean;
    /** 仅调试用户代码 */
    justMyCode?: boolean;
    /** 在入口处停止 */
    stopOnEntry?: boolean;
    /** 显示返回值 */
    showReturnValue?: boolean;
    /** 重定向输出 */
    redirectOutput?: boolean;
    /** 调试子进程 */
    subProcess?: boolean;
    /** 自动重载配置 */
    autoReload?: any;
    /** 路径映射 */
    pathMappings?: any[];
}

/**
 * 配置文件结构
 */
export interface RunConfigurationFile {
    /** 配置文件版本 */
    version: string;
    /** 脚本路径到配置的映射 */
    configurations: { [scriptPath: string]: RunConfiguration };
}

/**
 * 配置存储服务接口
 */
export interface IRunConfigurationStorage {
    /**
     * 加载工作区的配置文件
     */
    load(workspaceFolder: Uri): Promise<RunConfigurationFile | undefined>;

    /**
     * 保存配置文件
     */
    save(workspaceFolder: Uri, config: RunConfigurationFile): Promise<void>;

    /**
     * 获取指定脚本的配置
     */
    getConfigForScript(workspaceFolder: Uri, scriptPath: string): Promise<RunConfiguration | undefined>;

    /**
     * 设置指定脚本的配置
     */
    setConfigForScript(workspaceFolder: Uri, scriptPath: string, config: RunConfiguration): Promise<void>;

    /**
     * 检查脚本是否已有配置
     */
    hasConfig(workspaceFolder: Uri, scriptPath: string): Promise<boolean>;
}

/**
 * 配置生成器接口
 */
export interface IRunConfigurationGenerator {
    /**
     * 为脚本生成默认配置
     */
    generateDefaultConfig(scriptUri: Uri, workspaceFolder: Uri): Promise<RunConfiguration>;
}

/**
 * 配置服务接口
 */
export interface IRunConfigurationService {
    /**
     * 获取或创建脚本的运行配置
     * @param scriptUri 脚本 URI
     * @param options 选项
     * @returns 运行配置，如果用户取消则返回 undefined
     */
    getOrCreateConfig(
        scriptUri: Uri,
        options?: { forceCreate?: boolean; promptOnConflict?: boolean },
    ): Promise<RunConfiguration | undefined>;

    /**
     * 将配置应用到执行过程
     */
    applyConfigToExecution(scriptUri: Uri, config: RunConfiguration): Promise<void>;
}
