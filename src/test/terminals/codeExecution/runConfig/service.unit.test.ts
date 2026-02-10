// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { expect } from 'chai';
import { Uri } from 'vscode';
import * as sinon from 'sinon';
import { RunConfigurationService } from '../../../../client/terminals/codeExecution/runConfig/service';
import { IRunConfigurationStorage, IRunConfigurationGenerator } from '../../../../client/terminals/codeExecution/runConfig/types';
import { IApplicationShell, IWorkspaceService } from '../../../../client/common/application/types';

suite('Run Configuration Service Tests', () => {
    let service: RunConfigurationService;
    let storage: sinon.SinonStubbedInstance<IRunConfigurationStorage>;
    let generator: sinon.SinonStubbedInstance<IRunConfigurationGenerator>;
    let appShell: sinon.SinonStubbedInstance<IApplicationShell>;
    let workspaceService: sinon.SinonStubbedInstance<IWorkspaceService>;
    let scriptUri: Uri;
    let workspaceFolder: any;

    setup(() => {
        storage = {
            hasConfig: sinon.stub(),
            getConfigForScript: sinon.stub(),
            setConfigForScript: sinon.stub(),
        } as any;

        generator = {
            generateDefaultConfig: sinon.stub(),
        } as any;

        appShell = {
            showWarningMessage: sinon.stub(),
            showInformationMessage: sinon.stub(),
        } as any;

        workspaceService = {
            getWorkspaceFolder: sinon.stub(),
        } as any;

        service = new RunConfigurationService(
            storage as any,
            generator as any,
            appShell as any,
            workspaceService as any,
        );

        scriptUri = Uri.file('/workspace/test.py');
        workspaceFolder = {
            uri: Uri.file('/workspace'),
            name: 'workspace',
            index: 0,
        };
    });

    teardown(() => {
        sinon.restore();
    });

    test('Should return existing config when it exists and forceCreate is false', async () => {
        const existingConfig = {
            name: 'Test',
            program: '${workspaceFolder}/test.py',
            args: ['--test'],
        };

        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(true);
        storage.getConfigForScript.resolves(existingConfig);

        const result = await service.getOrCreateConfig(scriptUri, { forceCreate: false });

        expect(result).to.deep.equal(existingConfig);
        expect(generator.generateDefaultConfig.called).to.be.false;
    });

    test('Should create new config when it does not exist', async () => {
        const newConfig = {
            name: 'Test',
            program: '${workspaceFolder}/test.py',
            args: [],
        };

        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(false);
        generator.generateDefaultConfig.resolves(newConfig);
        storage.setConfigForScript.resolves();

        const result = await service.getOrCreateConfig(scriptUri);

        expect(result).to.deep.equal(newConfig);
        expect(generator.generateDefaultConfig.calledOnce).to.be.true;
        expect(storage.setConfigForScript.calledOnce).to.be.true;
        expect(appShell.showInformationMessage.calledOnce).to.be.true;
    });

    test('Should prompt user when config exists and promptOnConflict is true', async () => {
        const existingConfig = {
            name: 'Test',
            program: '${workspaceFolder}/test.py',
            args: ['--test'],
        };

        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(true);
        storage.getConfigForScript.resolves(existingConfig);
        appShell.showWarningMessage.resolves('保留现有配置' as any);

        const result = await service.getOrCreateConfig(scriptUri, {
            forceCreate: true,
            promptOnConflict: true,
        });

        expect(result).to.deep.equal(existingConfig);
        expect(appShell.showWarningMessage.calledOnce).to.be.true;
    });

    test('Should overwrite config when user chooses to overwrite', async () => {
        const newConfig = {
            name: 'New Test',
            program: '${workspaceFolder}/test.py',
            args: ['--new'],
        };

        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(true);
        appShell.showWarningMessage.resolves('覆盖' as any);
        generator.generateDefaultConfig.resolves(newConfig);
        storage.setConfigForScript.resolves();

        const result = await service.getOrCreateConfig(scriptUri, {
            forceCreate: true,
            promptOnConflict: true,
        });

        expect(result).to.deep.equal(newConfig);
        expect(generator.generateDefaultConfig.calledOnce).to.be.true;
        expect(storage.setConfigForScript.calledOnce).to.be.true;
    });

    test('Should return undefined when user cancels', async () => {
        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(true);
        appShell.showWarningMessage.resolves('取消' as any);

        const result = await service.getOrCreateConfig(scriptUri, {
            forceCreate: true,
            promptOnConflict: true,
        });

        expect(result).to.be.undefined;
        expect(generator.generateDefaultConfig.called).to.be.false;
    });

    test('Should return undefined when user dismisses the dialog', async () => {
        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(true);
        // 用户关闭对话框时 showWarningMessage 返回 undefined
        appShell.showWarningMessage.resolves(undefined as any);

        const result = await service.getOrCreateConfig(scriptUri, {
            forceCreate: true,
            promptOnConflict: true,
        });

        expect(result).to.be.undefined;
        expect(generator.generateDefaultConfig.called).to.be.false;
    });

    test('Should return undefined when no workspace folder found', async () => {
        workspaceService.getWorkspaceFolder.returns(undefined);

        const result = await service.getOrCreateConfig(scriptUri);

        expect(result).to.be.undefined;
        expect(storage.hasConfig.called).to.be.false;
    });

    test('Should force create new config when forceCreate is true', async () => {
        const newConfig = {
            name: 'Test',
            program: '${workspaceFolder}/test.py',
            args: [],
        };

        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(true);
        generator.generateDefaultConfig.resolves(newConfig);
        storage.setConfigForScript.resolves();

        const result = await service.getOrCreateConfig(scriptUri, {
            forceCreate: true,
            promptOnConflict: false,
        });

        expect(result).to.deep.equal(newConfig);
        expect(generator.generateDefaultConfig.calledOnce).to.be.true;
        expect(appShell.showWarningMessage.called).to.be.false;
    });

    test('Should show notification after creating config', async () => {
        const newConfig = {
            name: 'Test',
            program: '${workspaceFolder}/test.py',
            args: [],
        };

        workspaceService.getWorkspaceFolder.returns(workspaceFolder);
        storage.hasConfig.resolves(false);
        generator.generateDefaultConfig.resolves(newConfig);
        storage.setConfigForScript.resolves();

        await service.getOrCreateConfig(scriptUri);

        expect(appShell.showInformationMessage.calledOnce).to.be.true;
        const message = appShell.showInformationMessage.firstCall.args[0];
        expect(message).to.include('test.py');
    });
});
