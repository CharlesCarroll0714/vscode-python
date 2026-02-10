# Python 脚本运行配置系统

## 功能概述

这个功能为 VSCode Python 扩展添加了自动配置生成系统，允许为每个 Python 脚本创建独立的运行配置，存储在 `.vscode/python-run-configs.json` 中。

## 主要特性

### 1. 自动配置生成
- 首次运行 Python 脚本时自动生成默认配置
- 配置包含脚本路径、参数、环境变量、工作目录等
- 支持所有 launch.json 的配置项

### 2. 独立脚本配置
- 每个脚本可以有自己的运行参数
- 不再需要修改全局设置
- 配置文件可以提交到版本控制，方便团队协作

### 3. 命令支持
- `Python: Create Run Configuration for Python File` - 为当前文件创建配置
- `Python: Edit Run Configurations` - 打开配置文件进行编辑

## 配置文件格式

配置文件位于 `.vscode/python-run-configs.json`：

```json
{
  "version": "1.0.0",
  "configurations": {
    "相对路径/script.py": {
      "name": "配置名称",
      "program": "${workspaceFolder}/相对路径/script.py",
      "args": ["--arg1", "value1"],
      "env": {
        "ENV_VAR": "value"
      },
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal",
      "pythonPath": "解释器路径",
      "justMyCode": true,
      "redirectOutput": true
    }
  }
}
```

## 支持的配置项

### 基础配置
- `name` - 配置名称
- `program` - 脚本路径（支持 `${workspaceFolder}` 变量）
- `args` - 命令行参数数组
- `env` - 环境变量对象
- `envFile` - 环境变量文件路径
- `cwd` - 工作目录
- `console` - 控制台类型：`integratedTerminal` | `externalTerminal` | `internalConsole`
- `pythonPath` - Python 解释器路径

### 调试配置
- `django` - Django 调试支持
- `jinja` - Jinja 模板调试支持
- `justMyCode` - 仅调试用户代码
- `stopOnEntry` - 在入口处停止
- `showReturnValue` - 显示返回值
- `redirectOutput` - 重定向输出
- `subProcess` - 调试子进程
- `autoReload` - 自动重载配置
- `pathMappings` - 路径映射

## 使用方法

### 方法 1：自动生成（推荐）
1. 打开一个 Python 文件
2. 点击右上角的运行按钮或使用 `Python: Run Python File in Terminal` 命令
3. 系统会自动为该脚本生成默认配置
4. 配置保存在 `.vscode/python-run-configs.json`

### 方法 2：手动创建
1. 右键点击 Python 文件
2. 选择 `Python: Create Run Configuration for Python File`
3. 系统会生成配置并显示通知

### 方法 3：直接编辑
1. 使用命令面板执行 `Python: Edit Run Configurations`
2. 或直接编辑 `.vscode/python-run-configs.json` 文件

## 配置示例

### 示例 1：带参数和环境变量的脚本
```json
{
  "version": "1.0.0",
  "configurations": {
    "src/api_server.py": {
      "name": "Run API Server",
      "program": "${workspaceFolder}/src/api_server.py",
      "args": ["--host", "0.0.0.0", "--port", "8000", "--debug"],
      "env": {
        "API_KEY": "dev-key-123",
        "DATABASE_URL": "postgresql://localhost/mydb",
        "LOG_LEVEL": "DEBUG"
      },
      "cwd": "${workspaceFolder}",
      "console": "integratedTerminal"
    }
  }
}
```

### 示例 2：数据处理脚本
```json
{
  "version": "1.0.0",
  "configurations": {
    "scripts/process_data.py": {
      "name": "Process Data",
      "program": "${workspaceFolder}/scripts/process_data.py",
      "args": [
        "--input", "data/raw/input.csv",
        "--output", "data/processed/output.csv",
        "--batch-size", "1000"
      ],
      "env": {
        "PYTHONPATH": "${workspaceFolder}/src"
      },
      "cwd": "${workspaceFolder}"
    }
  }
}
```

### 示例 3：Django 管理命令
```json
{
  "version": "1.0.0",
  "configurations": {
    "manage.py": {
      "name": "Django Runserver",
      "program": "${workspaceFolder}/manage.py",
      "args": ["runserver", "0.0.0.0:8000"],
      "env": {
        "DJANGO_SETTINGS_MODULE": "myproject.settings.dev",
        "DEBUG": "True"
      },
      "cwd": "${workspaceFolder}",
      "django": true
    }
  }
}
```

## 变量替换

配置支持以下 VS Code 变量：
- `${workspaceFolder}` - 工作区根目录
- 更多变量支持可以在未来扩展

## 架构说明

### 核心组件

1. **RunConfigurationStorage** (`storage.ts`)
   - 负责读写配置文件
   - 管理配置缓存
   - 路径规范化

2. **RunConfigurationGenerator** (`generator.ts`)
   - 生成默认配置
   - 自动检测解释器
   - 设置合理的默认值

3. **RunConfigurationService** (`service.ts`)
   - 协调配置获取和创建
   - 处理用户交互（提示、确认）
   - 管理配置生命周期

4. **RunConfigurationCommands** (`commands.ts`)
   - 注册 VS Code 命令
   - 提供用户界面入口

5. **CodeExecutionManager** 集成
   - 在执行前检查配置
   - 应用配置到执行过程
   - 解析配置变量

### 执行流程

```
用户点击运行按钮
    ↓
CodeExecutionManager.executeUsingExtension()
    ↓
检查是否存在运行配置
    ↓
如果不存在 → 生成默认配置 → 保存到文件
    ↓
如果存在 → 加载配置
    ↓
解析配置中的变量
    ↓
应用配置（参数、环境变量、工作目录）
    ↓
在终端中执行脚本
```

## 注意事项

### 当前限制
1. **环境变量支持**：由于 `runInTerminal` API 的限制，环境变量暂时无法直接应用。这是一个已知限制，需要通过其他机制实现。

2. **配置键格式**：配置键使用相对于工作区根目录的路径，使用正斜杠 `/`。

3. **首次运行**：首次运行脚本时会自动生成配置，不会提示用户。

### 最佳实践
1. 将 `.vscode/python-run-configs.json` 提交到版本控制
2. 为不同环境（开发、测试、生产）创建不同的配置
3. 使用环境变量文件 (`envFile`) 管理敏感信息
4. 定期检查和更新配置

## 未来改进

### 计划中的功能
- [ ] 支持配置模板
- [ ] 配置继承（从全局配置继承默认值）
- [ ] 配置迁移工具
- [ ] JSON Schema 验证
- [ ] 环境变量的完整支持
- [ ] 配置导入/导出
- [ ] 配置分组和标签

### 可能的扩展
- 支持更多 VS Code 变量
- 集成到调试配置
- 配置共享和同步
- 配置版本管理

## 故障排除

### 配置不生效
1. 检查配置文件路径是否正确
2. 确认配置键与脚本路径匹配
3. 查看 VS Code 输出面板的 Python 日志

### 配置文件损坏
1. 检查 JSON 格式是否正确
2. 使用 JSON 验证工具检查语法
3. 参考示例配置文件重新创建

### 命令找不到
1. 确认扩展已正确加载
2. 重新加载 VS Code 窗口
3. 检查是否在受信任的工作区中

## 相关文件

- `src/client/terminals/codeExecution/runConfig/types.ts` - 类型定义
- `src/client/terminals/codeExecution/runConfig/storage.ts` - 存储实现
- `src/client/terminals/codeExecution/runConfig/generator.ts` - 生成器实现
- `src/client/terminals/codeExecution/runConfig/service.ts` - 服务实现
- `src/client/terminals/codeExecution/runConfig/commands.ts` - 命令实现
- `src/client/terminals/codeExecution/codeExecutionManager.ts` - 执行管理器集成
