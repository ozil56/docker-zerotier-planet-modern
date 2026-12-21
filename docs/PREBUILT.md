# Linux amd64 · 无需编译 / No build required

[Release v2026.12.21](https://github.com/ozil56/docker-zerotier-planet-modern/releases/tag/v2026.12.21) · [中文指南](https://github.com/ozil56/docker-zerotier-planet-modern/blob/v2026.12.21/README.zh-CN.md) · [English guide](https://github.com/ozil56/docker-zerotier-planet-modern/blob/v2026.12.21/README.md)

## 简体中文

下载同一版本的 `planet-modern-2026.12.21-linux-amd64.tar.gz` 和 `SHA256SUMS`。包内含预构建的 Node.js、Web 管理端、依赖、初始化程序、Compose 配置和备份工具。适用于 Linux x86_64、Docker Engine 和 Compose v2.24+。需要 curl、tar、sha256sum 和 Docker 权限。

请先阅读 [Controller 许可](https://github.com/zerotier/ZeroTierOne/blob/1.16.2/nonfree/LICENSE.md)。安装脚本导入随包镜像，并从 ZeroTier 官方获取 1.16.2 成品，校验包与可执行文件后只读挂载。不安装宿主机服务。离线安装可预先下载[官方 deb](https://download.zerotier.com/debian/bookworm/pool/main/z/zerotier-one/zerotier-one_1.16.2_amd64.deb)，按原文件名放在解压目录的 compose.yaml 旁。无需编译或访问 Docker Hub。

### 全新安装

```sh
sha256sum -c SHA256SUMS
tar -xzf planet-modern-2026.12.21-linux-amd64.tar.gz
cd planet-modern-2026.12.21-linux-amd64
cp .env.example .env
chmod 600 .env
vi .env
```

填写真实 PUBLIC_IPV4，确认符合许可后将 ACCEPT_ZEROTIER_SOURCE_LICENSE 设为 yes。保留默认 PLANET_IMAGE。放行所选 UDP 端口，默认 9994。管理和下载端口默认仅本机可访问。

```sh
sh scripts/prepare.sh
docker compose --profile tools run --rm init
docker compose up -d --no-build planet
docker compose ps
sudo cat data/initial-admin-password.txt
```

保存初始密码后删除该密码文件。在电脑上运行 `ssh -N -L 3443:127.0.0.1:3443 user@YOUR_SERVER_IP`，打开 http://127.0.0.1:3443 ，使用 admin 登录。客户端部署见中文指南第 8 步。首次备份用 `sh scripts/backup.sh`，备份含秘密，须加密保管。

### 从 v2026.10.22 升级

1. 在原目录运行 `sh scripts/backup.sh`，验证备份并保存到安全位置。整个升级期间保留原目录和镜像。备份会短暂停服并恢复之前的运行状态。
2. 将新包解压到独立目录，复制原 .env，保留公网地址和端口，设置 `PLANET_IMAGE=planet-modern-ui:2026.12.21-amd64`，运行 `sh scripts/prepare.sh`。若使用自定义项目名，请保持一致。
3. 在原目录用 `docker compose down` 停止旧实例，确认已停止后用 root 权限和 `cp -a` 把整个 data 原样复制到新目录。切勿再次运行 init，切勿同时运行两份身份。
4. 在新目录执行 `docker compose up -d --no-build planet`。核对健康状态、原账号登录、网络、备注和客户端通信。回滚时先停止新实例，再从旧目录启动原版本和原数据。切换后新增的数据需另行处理。

升级保留原有管理员的全部网络权限。admin 为受保护账号。新账号默认没有授权，进入 Users → 设置范围，按需勾选网络。仅支持 1 至 48 位的英文字母、数字、点、下划线、短横线账号，首位为字母或数字，保留名不可用。升级前请用旧版检查已有账号。旧备注按当前成员关系一次性复制到各网络，旧文件保留。给其他人授权前请检查各网络备注。

## English

Download the **linux-amd64.tar.gz** asset and **SHA256SUMS** together. The archive contains the prebuilt Node.js and UI runtime, dependencies, Compose configuration and utilities. Use Linux x86_64 with Docker Engine, Compose v2.24+, curl, sha256sum and tar. Check the [Controller license](https://github.com/zerotier/ZeroTierOne/blob/1.16.2/nonfree/LICENSE.md) first. The preparation script loads the image and retrieves the official 1.16.2 binary. It verifies both hashes and mounts the executable read-only. For offline setup, place the [official package](https://download.zerotier.com/debian/bookworm/pool/main/z/zerotier-one/zerotier-one_1.16.2_amd64.deb) next to compose.yaml under its original name.

**Fresh install only.** Use the two shell blocks above. Set PUBLIC_IPV4 and, if eligible, ACCEPT_ZEROTIER_SOURCE_LICENSE=yes in .env. Keep the supplied PLANET_IMAGE. Allow UDP 9994 or your chosen port. Save the initial password securely and remove the plaintext file. See steps 7–9 of the English guide for SSH access, client setup and backups.

**Upgrade from v2026.10.22.** Back up the existing installation with `sh scripts/backup.sh` and verify it. Extract the new release separately, copy .env and set PLANET_IMAGE=planet-modern-ui:2026.12.21-amd64. Run `sh scripts/prepare.sh`. Stop the original with `docker compose down`, copy the entire data directory with ownership preserved using `cp -a` as root, then start in the new directory with `docker compose up -d --no-build planet`. Never reinitialize existing data or run the same identity twice. Verify health, accounts, labels and client traffic. For rollback stop the new instance first, then restart the old version with its matching original data. Later changes require separate reconciliation.

Existing administrators retain full access. Keep the protected admin account. Check legacy logins before upgrading. Names must start with an alphanumeric character and contain 1–48 ASCII letters, digits, dots, underscores or hyphens. Reserved names are excluded. A new selected-scope account starts with no networks. Under Users, choose 设置范围 (scope) to assign networks. Legacy labels are copied once for each current membership. Review labels before delegating access.
