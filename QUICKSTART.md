# Python 运行配置系统 - 快速入门指南

## 🚀 快速开始

### 第一次使用

1. **打开你的 Python 项目**
   ```bash
   cd your-python-project
   code .
   ```

2. **运行任何 Python 脚本**
   - 打开一个 `.py` 文件
   - 点击右上角的 ▶️ 运行按钮
   - 或按 `Ctrl+F5` (Windows/Linux) / `Cmd+F5` (Mac)

3. **自动生成配置**
   - 系统会自动在 `.vscode/python-run-configs.json` 中创建配置
   - 你会看到一个通知："已为 xxx.py 创建运行配置"

### 编辑配置

**方法 1：使用命令**
1. 按 `Ctrl+Shift+P` (Windows/Linux) / `Cmd+Shift+P` (Mac) 打开命令面板
2. 输入 "Edit Run Configurations"
3. 选择 `Python: Edit Run Configurations`

**方法 2：直接编辑文件**
1. 打开 `.vscode/python-run-configs.json`
2. 修改你需要的配置

### 配置示例

#### 基础配置
```json
{
  "version": "1.0.0",
  "configurations": {
    "main.py": {
      "name": "Run main.py",
      "program": "${workspaceFolder}/main.py",
      "args": [],
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal"
    }
  }
}
```

#### 带参数的配置
```json
{
  "version": "1.0.0",
  "configurations": {
    "process.py": {
      "name": "Process Data",
      "program": "${workspaceFolder}/process.py",
      "args": [
        "--input", "data/input.csv",
        "--output", "data/output.csv",
        "--verbose"
      ],
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal"
    }
  }
}
```

#### 带环境变量的配置
```json
{
  "version": "1.0.0",
  "configurations": {
    "server.py": {
      "name": "Run Server",
      "program": "${workspaceFolder}/server.py",
      "args": ["--port", "8000"],
      "env": {
        "DEBUG": "true",
        "API_KEY": "your-api-key",
        "DATABASE_URL": "sqlite:///dev.db"
      },
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal"
    }
  }
}
```

## 📝 常用配置项

### 必需配置
- `program` - 脚本路径（使用 `${workspaceFolder}` 变量）

### 常用配置
- `name` - 配置名称（可选，默认为 "Run xxx.py"）
- `args` - 命令行参数数组
- `env` - 环境变量对象
- `cwd` - 工作目录（默认为 `${workspaceFolder}`）
- `console` - 控制台类型：
  - `"integratedTerminal"` - 集成终端（推荐）
  - `"externalTerminal"` - 外部终端
  - `"internalConsole"` - 内部控制台

### 高级配置
- `pythonPath` - 指定 Python 解释器路径
- `envFile` - 环境变量文件路径（如 `.env`）
- `justMyCode` - 仅调试用户代码（默认 `true`）
- `django` - 启用 Django 调试支持
- `jinja` - 启用 Jinja 模板调试支持

## 🎯 实际使用场景

### 场景 1：数据处理脚本
```json
{
  "scripts/process_data.py": {
    "name": "Process Customer Data",
    "program": "${workspaceFolder}/scripts/process_data.py",
    "args": [
      "--input", "data/customers.csv",
      "--output", "data/processed/",
      "--batch-size", "1000"
    ],
    "env": {
      "PYTHONPATH": "${workspaceFolder}/src"
    }
  }
}
```

### 场景 2：Web 服务器
```json
{
  "app.py": {
    "name": "Development Server",
    "program": "${workspaceFolder}/app.py",
    "args": ["--host", "0.0.0.0", "--port", "5000", "--debug"],
    "env": {
      "FLASK_ENV": "development",
      "SECRET_KEY": "dev-secret-key",
      "DATABASE_URL": "sqlite:///dev.db"
    }
  }
}
```

### 场景 3：测试运行器
```json
{
  "tests/run_tests.py": {
    "name": "Run All Tests",
    "program": "${workspaceFolder}/tests/run_tests.py",
    "args": ["-v", "--coverage", "--html-report"],
    "env": {
      "TESTING": "true",
      "DATABASE_URL": "sqlite:///:memory:"
    },
    "justMyCode": false
  }
}
```

### 场景 4：Django 项目
```json
{
  "manage.py": {
    "name": "Django Runserver",
    "program": "${workspaceFolder}/manage.py",
    "args": ["runserver", "0.0.0.0:8000"],
    "env": {
      "DJANGO_SETTINGS_MODULE": "myproject.settings.dev",
      "DEBUG": "True"
    },
    "django": true
  }
}
```

## 💡 最佳实践

### 1. 版本控制
✅ **推荐**：将 `.vscode/python-run-configs.json` 提交到 Git
```bash
git add .vscode/python-run-configs.json
git commit -m "Add Python run configurations"
```

### 2. 敏感信息处理
❌ **不要**：在配置中直接写入密码、API 密钥等敏感信息
✅ **推荐**：使用环境变量文件
```json
{
  "app.py": {
    "envFile": "${workspaceFolder}/.env",
    "env": {
      "ENV": "development"
    }
  }
}
```

然后在 `.env` 文件中（不要提交到 Git）：
```
API_KEY=your-secret-key
DATABASE_PASSWORD=your-password
```

### 3. 团队协作
为常用脚本创建配置，方便团队成员使用：
```json
{
  "scripts/setup_db.py": {
    "name": "Setup Database",
    "program": "${workspaceFolder}/scripts/setup_db.py",
    "args": ["--create-tables", "--seed-data"]
  },
  "scripts/run_migrations.py": {
    "name": "Run Migrations",
    "program": "${workspaceFolder}/scripts/run_migrations.py"
  }
}
```

### 4. 不同环境配置
为不同环境创建不同的配置：
```json
{
  "app.py": {
    "name": "Development Server",
    "args": ["--env", "dev"],
    "env": {
      "DEBUG": "true"
    }
  },
  "app_prod.py": {
    "name": "Production Server",
    "program": "${workspaceFolder}/app.py",
    "args": ["--env", "prod"],
    "env": {
      "DEBUG": "false"
    }
  }
}
```

## 🔧 故障排除

### 问题 1：配置不生效
**症状**：修改了配置但运行时没有使用新配置

**解决方案**：
1. 检查配置文件路径是否正确
2. 确认配置键与脚本路径匹配（使用相对路径）
3. 重新加载 VS Code 窗口

### 问题 2：找不到命令
**症状**：命令面板中找不到 "Create Run Configuration" 命令

**解决方案**：
1. 确认 Python 扩展已正确加载
2. 检查是否在受信任的工作区中
3. 重新加载 VS Code 窗口

### 问题 3：配置文件格式错误
**症状**：配置文件无法加载

**解决方案**：
1. 使用 JSON 验证工具检查语法
2. 确认所有字符串都用双引号
3. 检查是否有多余的逗号
4. 参考示例配置文件

## 📚 更多资源

- 完整文档：`src/client/terminals/codeExecution/runConfig/README.md`
- 示例配置：`.vscode/python-run-configs.example.json`
- 实现总结：`IMPLEMENTATION_SUMMARY.md`

## 🎉 开始使用

现在你已经了解了基础知识，开始为你的 Python 脚本创建配置吧！

1. 打开一个 Python 文件
2. 点击运行按钮
3. 编辑生成的配置
4. 享受更高效的开发体验！
