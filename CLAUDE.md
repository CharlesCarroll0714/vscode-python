# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

这是 Microsoft 官方的 Python VS Code 扩展，为 Python 开发提供语言支持、调试、测试、环境管理等功能。

## 常用开发命令

### 编译和构建
```bash
# TypeScript 编译（带 watch 模式）
npm run compile

# 完整的 webpack 打包（生产构建）
npm run webpack

# 清理构建产物
gulp clean
# 或
npm run clean
```

### 测试
```bash
# 运行单元测试
npm run test:unittests

# 运行单元测试并生成覆盖率报告
npm run test:unittests:cover

# 运行功能测试
npm run test:functional

# 运行功能测试并生成覆盖率报告
npm run test:functional:cover

# 生成覆盖率报告
npm run test:cover:report

# 运行所有测试（标准测试 + 多根工作区测试）
npm run test
```

### 代码质量检查
```bash
# ESLint 检查
npm run lint

# ESLint 自动修复
npm run lint-fix

# Prettier 格式检查
npm run format-check

# Prettier 自动格式化
npm run format-fix

# 检查 Python 文件（ruff + pyright）
npm run check-python
```

### 调试扩展
在 VS Code 中按 F5 或使用 "Extension" 启动配置来调试扩展。预启动任务会自动编译 TypeScript。

## 代码架构

### 核心目录结构

- **`src/client/`** - 扩展的主要 TypeScript 代码
  - **`extension.ts`** - 扩展入口点，处理激活和停用
  - **`extensionActivation.ts`** - 组件激活逻辑
  - **`extensionInit.ts`** - 初始化全局状态和组件

- **`python_files/`** - Python 辅助脚本
  - 用于测试发现、环境检测、REPL 等功能
  - 包含 pytest、unittest 适配器

### 主要功能模块

#### 1. 依赖注入系统 (`ioc/`)
- 使用 **Inversify** 作为 IoC 容器
- `ServiceManager` 管理服务注册和解析
- 每个模块通过 `serviceRegistry.ts` 注册其服务
- 服务通过接口（Symbol）标识，支持单例和瞬态生命周期

#### 2. 扩展激活 (`activation/`)
- `ExtensionActivationManager` 协调所有激活服务
- 支持工作区级别和单次激活服务
- 区分受信任/不受信任工作区、虚拟工作区

#### 3. Python 环境管理 (`pythonEnvironments/`)
- **定位器（Locators）**：发现不同类型的 Python 环境
  - Conda、venv、Poetry、Pipenv、Pyenv、Hatch、Pixi 等
  - Windows Registry、Microsoft Store
  - 工作区和全局虚拟环境
- **解析器（Resolver）**：获取环境详细信息
- **缓存系统**：持久化环境信息以提高性能
- 支持原生 Python 查找器（Rust 实现）

#### 4. 解释器服务 (`interpreter/`)
- `IInterpreterService` - 管理解释器选择和配置
- 自动选择工作区的最佳解释器
- 处理解释器路径更新和配置

#### 5. 测试框架 (`testing/`)
- 支持 pytest 和 unittest
- `TestController` - VS Code 测试 API 集成
- 测试发现、执行和调试
- Python 脚本在 `python_files/vscode_pytest/` 和 `python_files/unittestadapter/`

#### 6. 语言服务器 (`languageServer/`)
- 与 Pylance 扩展集成
- 支持 Jedi 语言服务器（传统）
- 处理语言服务器激活和配置

#### 7. 终端和 REPL (`terminals/`, `repl/`)
- 终端中的代码执行
- Python REPL 集成（传统和原生）
- 环境激活脚本
- Shell 集成支持

#### 8. 调试器 (`debugger/`)
- 与 Python Debugger 扩展集成
- 调试配置提供程序
- 支持 Django、Flask、远程调试等

#### 9. AI 聊天集成 (`chat/`)
- 语言模型工具注册
- 提供 Python 环境信息、包安装等工具

### 关键设计模式

1. **服务注册模式**
   - 每个模块有 `serviceRegistry.ts` 文件
   - 在激活时注册服务到 IoC 容器
   - 示例：`registerTypes(serviceManager: IServiceManager)`

2. **组件激活模式**
   - 组件返回 `ActivationResult`，包含完成 Promise
   - 支持后台操作不阻塞激活
   - 区分关键和非关键操作

3. **事件驱动架构**
   - 使用 VS Code 的 `Event` 和 `EventEmitter`
   - 环境变化、配置更新等通过事件传播
   - 示例：`onDidChangeInterpreters`、`onDidChangeConfiguration`

4. **定位器-解析器模式**（Python 环境）
   - **定位器**：快速发现环境位置
   - **解析器**：延迟获取详细信息
   - **缓存**：持久化结果以提高性能

## 开发注意事项

### TypeScript 配置
- 目标：ES2018
- 模块系统：NodeNext
- 启用严格模式和装饰器
- 输出目录：`out/`

### 测试文件位置
- 单元测试：`src/test/**/*.unit.test.ts`
- 功能测试：`src/test/**/*.functional.test.ts`
- 测试配置：`build/.mocha.*.json`

### Webpack 配置
- 主配置：`build/webpack/webpack.extension.config.js`
- 浏览器配置：`build/webpack/webpack.extension.browser.config.js`
- 依赖配置：`build/webpack/webpack.extension.dependencies.config.js`

### Python 文件检查
Python 辅助脚本使用 Ruff 和 Pyright 进行类型检查和格式化。修改 `python_files/` 中的代码后运行 `npm run check-python`。

### 扩展依赖
扩展会自动安装以下依赖扩展：
- **Pylance** - Python 语言服务器
- **Python Debugger** - 调试支持
- **Python Environments** - 环境管理（实验性）

### 调试环境变量
在 `.vscode/launch.json` 中配置：
- `XVSC_PYTHON_FORCE_LOGGING=1` - 启用详细日志
- `VSC_PYTHON_LOAD_EXPERIMENTS_FROM_FILE=1` - 从文件加载实验
- `XVSC_PYTHON_LOG_TELEMETRY=1` - 记录遥测数据
