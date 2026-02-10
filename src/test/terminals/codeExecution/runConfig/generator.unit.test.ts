// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { expect } from 'chai';
import { Uri } from 'vscode';
import * as sinon from 'sinon';
import { RunConfigurationGenerator } from '../../../../client/terminals/codeExecution/runConfig/generator';
import { IInterpreterService } from '../../../../client/interpreter/contracts';

suite('Run Configuration Generator Tests', () => {
    let generator: RunConfigurationGenerator;
    let interpreterService: sinon.SinonStubbedInstance<IInterpreterService>;
    let workspaceFolder: Uri;
    let scriptUri: Uri;

    setup(() => {
        interpreterService = {
            getActiveInterpreter: sinon.stub(),
        } as any;

        generator = new RunConfigurationGenerator(interpreterService as any);
        workspaceFolder = Uri.file('/workspace');
        scriptUri = Uri.file('/workspace/src/test.py');
    });

    teardown(() => {
        sinon.restore();
    });

    test('Should generate default config with interpreter path', async () => {
        const mockInterpreter = {
            path: '/usr/bin/python3',
            displayName: 'Python 3.9',
        };

        interpreterService.getActiveInterpreter.resolves(mockInterpreter as any);

        const config = await generator.generateDefaultConfig(scriptUri, workspaceFolder);

        expect(config.name).to.equal('Run test.py');
        expect(config.program).to.equal('${workspaceFolder}/src/test.py');
        expect(config.args).to.be.an('array').that.is.empty;
        expect(config.env).to.be.an('object').that.is.empty;
        expect(config.cwd).to.equal('${workspaceFolder}');
        expect(config.console).to.equal('integratedTerminal');
        expect(config.pythonPath).to.equal('/usr/bin/python3');
        expect(config.justMyCode).to.be.true;
        expect(config.redirectOutput).to.be.true;
    });

    test('Should generate config without pythonPath when no interpreter found', async () => {
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(scriptUri, workspaceFolder);

        expect(config.name).to.equal('Run test.py');
        expect(config.pythonPath).to.be.undefined;
    });

    test('Should handle nested script paths correctly', async () => {
        const nestedScriptUri = Uri.file('/workspace/src/utils/helper.py');
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(nestedScriptUri, workspaceFolder);

        expect(config.name).to.equal('Run helper.py');
        expect(config.program).to.equal('${workspaceFolder}/src/utils/helper.py');
    });

    test('Should normalize Windows paths to forward slashes', async () => {
        const windowsScriptUri = Uri.file('C:\\workspace\\src\\test.py');
        const windowsWorkspaceFolder = Uri.file('C:\\workspace');
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(windowsScriptUri, windowsWorkspaceFolder);

        // The program path should use forward slashes
        expect(config.program).to.include('/');
        expect(config.program).to.not.include('\\');
    });

    test('Should set default console to integratedTerminal', async () => {
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(scriptUri, workspaceFolder);

        expect(config.console).to.equal('integratedTerminal');
    });

    test('Should set justMyCode to true by default', async () => {
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(scriptUri, workspaceFolder);

        expect(config.justMyCode).to.be.true;
    });

    test('Should set redirectOutput to true by default', async () => {
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(scriptUri, workspaceFolder);

        expect(config.redirectOutput).to.be.true;
    });

    test('Should initialize empty args array', async () => {
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(scriptUri, workspaceFolder);

        expect(config.args).to.be.an('array').that.is.empty;
    });

    test('Should initialize empty env object', async () => {
        interpreterService.getActiveInterpreter.resolves(undefined);

        const config = await generator.generateDefaultConfig(scriptUri, workspaceFolder);

        expect(config.env).to.be.an('object').that.is.empty;
    });
});
