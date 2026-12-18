# OurWorld 部署手册

## 给服务器智能体的任务

在这台共享服务器上部署 [ZhangNy301/OurWorld](https://github.com/ZhangNy301/OurWorld) 的已通过测试的 main 版本。先检查本机 Docker、现有反向代理、域名解析、端口和磁盘。沿用现有网关，勿替换其他站点配置。正式游戏仅使用 ourworld.play.ningyi.homes，管理页仅使用 dev.play.ningyi.homes。此任务不接管 play.ningyi.homes、根域或其他服务。没有 DNS 权限时完成本机部署并列出缺少的记录。初次部署完成后生成一个管理员和四个玩家单次码，保存到仅所有者可读的本机文件。只向所有者报告保存位置，切勿发进仓库或运行日志。未经所有者配置，不启用 AI 计费、公开提案或自动发布。

## 1　检查环境

需要 Linux、Bash、flock、git、curl、tar、可用的 Docker Engine 和现有公网 HTTPS 入口。下列示例假设代理运行在宿主机，命令使用同一个有 Docker 权限的部署用户执行。容器仅绑定宿主机回环，不能从公网直接访问。游戏和管理页共享一个后端，按原始 Host 提供对应入口。

```sh
git clone https://github.com/ZhangNy301/OurWorld.git
cd OurWorld
git rev-parse HEAD
git status --short
docker info >/dev/null
docker ps --format '{{.Names}} {{.Ports}}'
ss -ltn | grep -E ':(80|443|18787) ' || true
```

核对 [Actions](https://github.com/ZhangNy301/OurWorld/actions/workflows/test.yml) 中相同提交的 island 和 release 检查。首次部署确认没有重名容器或端口冲突。端口被占时改用未使用的高端口，后续每次操作保持 OW_PORT 一致，代理配置同步修改。不要清理其他服务。

可选配置为部署用户的 ~/.ourworld/game.env，权限 600，目录 700。只允许 MAX_PLAYERS、WORLD_SEED、ISSUES_TOKEN 三个键，每行一个，不加引号。默认人数为 6，含管理员。首次启动未指定非零整数种子时自动生成，已有存档继续用原值。仅想复现离线岛屿时设 WORLD_SEED=87122。

## 2　启动

```sh
bash ops/release.sh deploy
curl -fsS http://127.0.0.1:18787/health
curl -fsS -H 'Host: dev.play.ningyi.homes' http://127.0.0.1:18787/ | grep '营地管理'
```

脚本从干净 main 的 Git 对象构建。容器 ourworld-live 的数据卷挂在 /state。每个实例限 1.5 CPU 和 768 MiB，端口默认为 127.0.0.1:18787。部署时不自动改 DNS、代理、防火墙或系统服务。

## 3　接入 HTTPS

为 ourworld.play 和 dev.play 各配置一条指向服务器入口的 A 或 CNAME 记录。只在已验证 IPv6 连通时添加 AAAA。按需单独添加 pr-编号.play。通配符 *.ningyi.homes 的证书不覆盖这些多级名字。检查域名拼写为 ningyi。

- 宿主机 Caddy 可将 [Caddyfile](Caddyfile) 作为独立片段合并，先备份、校验再平滑重载。勿另起占用 80 或 443 的代理。
- 现有 Nginx 只添加两个指定主机的独立站点，沿用本机证书管理。已启用 TLS 的 server 块内可参考下面的配置。确保指向本机回环，必须覆盖外部传进来的 X-Real-IP。
- 若网关在容器内，容器的回环地址不指向宿主机。先核对现有网关拓扑，采用内部专用网络或宿主机转发。不要把 18787 暴露到公网。若使用 CDN，还需使 WebSocket 和 API 路径不缓存。

```nginx
location / {
    proxy_pass http://127.0.0.1:18787;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_read_timeout 120s;
}
```

```sh
curl -fsS https://ourworld.play.ningyi.homes/health
curl -fsS https://dev.play.ningyi.homes/ | grep '营地管理'
```

## 4　初次邀请

只执行一次。两个文件分别属于管理员和普通玩家，禁止把整份凭据发进群。邀请 7 天内单次有效。管理员先从游戏入口注册，管理页再单独登录。管理页支持查在线列表、查看种子与版本、增发普通邀请以及逐条公开提案。

```sh
umask 077
mkdir -p "$HOME/.ourworld"
set -C
bash ops/release.sh admin > "$HOME/.ourworld/first-admin.txt"
bash ops/release.sh invite 4 > "$HOME/.ourworld/first-guests.txt"
set +C
```

在相互独立的浏览器配置里验证注册、/live 返回 101、走动互见、重连、F8 投票和管理页。仅 /health 成功无法证明 WebSocket 正常。完成后向所有者报告提交号、两个地址、检测结果、回滚点和未完成事项。不要在脚本里注册真实玩家。

## 5　共创与 AI

游戏在本地数据库保存提案和投票，默认不公开。需要从管理页发 Issue 时，所有者在服务器配置仅本仓库 Issues 写入权限的细粒度令牌 ISSUES_TOKEN 并重新部署。后台确认后对所有人公开标题、正文和坐标。检查提案中是否有人名、密钥或私人消息。令牌不要放进浏览器、容器镜像或 Git 文件。发布遇到网络中断时先检查 GitHub 是否已经收到。

可选的 Workshop 工作流使用独立计费的 OpenAI API，和玩家的游戏账号无关。服务器不需要 OpenAI 凭据。启用前由所有者设置预算，检查默认分支和 Actions 权限。

1. 在 GitHub 仓库的 Actions secrets 添加 OPENAI_API_KEY，在 Actions variables 设置 ENABLE_AGENT=true。允许 Actions 创建拉取请求。仅使用 GitHub 托管的临时运行器。
2. 创建 ready-for-dev 标签。仓库所有者检查提案后亲自添加该标签，才会触发一次开发。新提案和普通评论不自动消耗额度。提案可能提交给模型处理。
3. 模型分析玩法、写试验代码、测试和说明。工作流另起任务把允许目录中的补丁提交为草稿 PR。超时、额度不足、没有补丁或测试失败时检查日志。不会自动合并。服务端和权限变更需另行人工处理。
4. GitHub 默认令牌产生的 PR 不保证触发下一次 CI。到 Actions → Test OurWorld → Run workflow 选择对应分支，核对版本并审查代码。普通 PR 也可下载单人离线构建。开发智能体可以改测试，验收必须检查原有覆盖和实际游戏效果。
5. 不启用 API 时，各人可在自己的设备上用已授权的编程工具领取同一仓库的 Issue，独立提交 PR。无需把登录凭证交给服务器。

## 6　按需启动 PR 联机试玩服

从可信的 main 工作区执行。公开 PR 会运行任意代码，先检查全部改动及依赖，尤其是 server、启动脚本、包和前端网络请求。下面只适用于已审查信任的代码，陌生提交请用单独临时 VM。容器不是恶意代码沙箱。不要把部署机注册成公开仓库的自托管 CI Runner。

```sh
# 用实际 PR 编号、审查通过的完整 40 位提交号和空闲端口替换参数
bash ops/release.sh preview 12 REVIEWED_FULL_SHA 18812
```

脚本校验 PR 当前提交号，独立挂载新的空卷，正式服在线时只取相同地图种子。账号、会话、提案、令牌和位置均不会复制。按输出片段接入 pr-12.play.ningyi.homes，独立签发邀请码。试玩使用临时密码，不能复用正式服密码。试完先撤代理再执行下列命令。保留的旧卷按实际备份策略手动清理。

```sh
bash ops/release.sh remove-preview 12
```

## 7　升级、备份与回滚

通知玩家短暂下线，确认服务器磁盘够存新卷。升级前额外异机备份。示例在容器内用 SQLite 快照生成单一数据库，再复制到受保护的目录。

```sh
umask 077
docker exec ourworld-live node --input-type=module -e 'import {storage} from "./server/store.js"; import {backup} from "node:sqlite"; await backup(storage().db,"/state/backup.sqlite")'
docker cp ourworld-live:/state/backup.sqlite "$HOME/.ourworld/backup-$(date +%Y%m%d-%H%M%S).sqlite"
docker exec ourworld-live node -e 'require("node:fs").unlinkSync("/state/backup.sqlite")'
git pull --ff-only
# 先核对提交号和 CI 再执行
bash ops/release.sh deploy
```

正式服升级会停止旧进程，复制停机时的数据库到新卷，保留旧容器。健康检查失败时恢复旧容器。首发没有回滚点。上一版镜像和存档成对回滚，更新后新产生的账号或进度不会自动合并。回滚前备份当前数据库。若曾轮换令牌或撤销访问，回滚后要重新核对权限、邀请码和会话。

```sh
bash ops/release.sh rollback
```

记录卷名、版本和健康检查。仅在确认备份有效后处理不再使用的专属卷。不要执行全局 docker prune。
