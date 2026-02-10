// Copyright (c) Microsoft Corporation. All rights reserved.
// Licensed under the MIT License.

import { expect } from 'chai';
import * as path from 'path';
import { Uri } from 'vscode';
import * as sinon from 'sinon';
import { RunConfigurationStorage } from '../../../../client/terminals/codeExecution/runConfig/storage';
import { IFileSystem } from '../../../../client/common/platform/types';

suite('Run Configuration Storage Tests', () => {
    let storage: RunConfigurationStorage;
    let fileSystem: sinon.SinonStubbedInstance<IFileSystem>;
    let workspaceFolder: Uri;

    setup(() => {
        fileSystem = {
            fileExists: sinon.stub(),
            directoryExists: sinon.stub(),
            readFile: sinon.stub(),
            writeFile: sinon.stub(),
            createDirectory: sinon.stub(),
        } as any;

        storage = new RunConfigurationStorage(fileSystem as any);
        workspaceFolder = Uri.file('/workspace');
    });

    teardown(() => {
        sinon.restore();
    });

    test('Should return undefined when config file does not exist', async () => {
        fileSystem.fileExists.resolves(false);

        const result = await storage.load(workspaceFolder);

        expect(result).to.be.undefined;
    });

    test('Should load config file when it exists', async () => {
        const configContent = JSON.stringify({
            version: '1.0.0',
            configurations: {
                'test.py': {
                    name: 'Test',
                    program: '${workspaceFolder}/test.py',
                    args: ['--test'],
                },
            },
        });

        fileSystem.fileExists.resolves(true);
        fileSystem.readFile.resolves(configContent);

        const result = await storage.load(workspaceFolder);

        expect(result).to.not.be.undefined;
        expect(result?.version).to.equal('1.0.0');
        expect(result?.configurations['test.py']).to.not.be.undefined;
    });

    test('Should save config file correctly', async () => {
        const config = {
            version: '1.0.0',
            configurations: {
                'test.py': {
                    name: 'Test',
                    program: '${workspaceFolder}/test.py',
                    args: ['--test'],
                },
            },
        };

        fileSystem.directoryExists.resolves(true);
        fileSystem.writeFile.resolves();

        await storage.save(workspaceFolder, config);

        expect(fileSystem.writeFile.calledOnce).to.be.true;
        const writtenContent = fileSystem.writeFile.firstCall.args[1] as string;
        const parsedContent = JSON.parse(writtenContent);
        expect(parsedContent.version).to.equal('1.0.0');
    });

    test('Should create .vscode directory if it does not exist', async () => {
        const config = {
            version: '1.0.0',
            configurations: {},
        };

        fileSystem.directoryExists.resolves(false);
        fileSystem.createDirectory.resolves();
        fileSystem.writeFile.resolves();

        await storage.save(workspaceFolder, config);

        expect(fileSystem.createDirectory.calledOnce).to.be.true;
    });

    test('Should normalize script paths correctly', async () => {
        fileSystem.directoryExists.resolves(true);
        fileSystem.writeFile.resolves();

        const scriptPath = path.join(workspaceFolder.fsPath, 'src', 'test.py');
        const runConfig = {
            name: 'Test',
            program: scriptPath,
            args: [],
        };

        await storage.setConfigForScript(workspaceFolder, scriptPath, runConfig);

        // Verify the path is normalized to use forward slashes
        const savedConfig = fileSystem.writeFile.firstCall.args[1] as string;
        const parsedConfig = JSON.parse(savedConfig);
        expect(Object.keys(parsedConfig.configurations)[0]).to.equal('src/test.py');
    });

    test('Should get config for specific script', async () => {
        const configContent = JSON.stringify({
            version: '1.0.0',
            configurations: {
                'src/test.py': {
                    name: 'Test',
                    program: '${workspaceFolder}/src/test.py',
                    args: ['--test'],
                },
            },
        });

        fileSystem.fileExists.resolves(true);
        fileSystem.readFile.resolves(configContent);

        const scriptPath = path.join(workspaceFolder.fsPath, 'src', 'test.py');
        const result = await storage.getConfigForScript(workspaceFolder, scriptPath);

        expect(result).to.not.be.undefined;
        expect(result?.name).to.equal('Test');
        expect(result?.args).to.deep.equal(['--test']);
    });

    test('Should check if config exists for script', async () => {
        const configContent = JSON.stringify({
            version: '1.0.0',
            configurations: {
                'src/test.py': {
                    name: 'Test',
                    program: '${workspaceFolder}/src/test.py',
                },
            },
        });

        fileSystem.fileExists.resolves(true);
        fileSystem.readFile.resolves(configContent);

        const scriptPath = path.join(workspaceFolder.fsPath, 'src', 'test.py');
        const exists = await storage.hasConfig(workspaceFolder, scriptPath);

        expect(exists).to.be.true;
    });

    test('Should return false when config does not exist for script', async () => {
        const configContent = JSON.stringify({
            version: '1.0.0',
            configurations: {},
        });

        fileSystem.fileExists.resolves(true);
        fileSystem.readFile.resolves(configContent);

        const scriptPath = path.join(workspaceFolder.fsPath, 'src', 'other.py');
        const exists = await storage.hasConfig(workspaceFolder, scriptPath);

        expect(exists).to.be.false;
    });
});
