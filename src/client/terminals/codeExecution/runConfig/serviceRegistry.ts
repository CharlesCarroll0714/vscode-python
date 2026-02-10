// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { IServiceManager } from '../../../ioc/types';
import { IExtensionSingleActivationService } from '../../../activation/types';
import {
    IRunConfigurationStorage,
    IRunConfigurationGenerator,
    IRunConfigurationService,
} from './types';
import { RunConfigurationStorage } from './storage';
import { RunConfigurationGenerator } from './generator';
import { RunConfigurationService } from './service';
import { RunConfigurationCommands } from './commands';

/**
 * 注册运行配置相关的服务
 */
export function registerTypes(serviceManager: IServiceManager): void {
    serviceManager.addSingleton<IRunConfigurationStorage>(IRunConfigurationStorage, RunConfigurationStorage);
    serviceManager.addSingleton<IRunConfigurationGenerator>(IRunConfigurationGenerator, RunConfigurationGenerator);
    serviceManager.addSingleton<IRunConfigurationService>(IRunConfigurationService, RunConfigurationService);
    serviceManager.addSingleton<IExtensionSingleActivationService>(
        IExtensionSingleActivationService,
        RunConfigurationCommands,
    );
}
