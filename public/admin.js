const $ = (id) => document.getElementById(id);
const status = $("status"),
  tools = $("tools");
async function api(path, data) {
  const r = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : {},
  );
  const body = await r.json();
  if (!r.ok) throw Error(body.error);
  return body;
}
function button(parent, label, action) {
  const b = document.createElement("button");
  b.textContent = label;
  b.onclick = async () => {
    b.disabled = true;
    try {
      await action();
    } catch (e) {
      alert(e.message);
    } finally {
      b.disabled = false;
    }
  };
  parent.append(b);
}
async function main() {
  const me = await api("me");
  if (!me.id) {
    status.textContent = "请使用在游戏中注册的管理员账号登录";
    tools.innerHTML =
      '<form><input required name="name" placeholder="昵称"><input required type="password" name="password" placeholder="密码"><button class="primary">登录</button></form>';
    tools.firstChild.onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api("login", Object.fromEntries(new FormData(e.target)));
        location.reload();
      } catch (err) {
        status.textContent = err.message;
      }
    };
    return;
  }
  button(tools, "退出", async () => {
    await api("logout", {});
    location.reload();
  });
  const info = await api("status");
  status.textContent =
    "版本 " +
    info.version +
    "　·　种子 " +
    info.seed +
    "\n在线 " +
    info.online.length +
    " / " +
    info.limit +
    "　" +
    info.online.join("、") +
    "\n" +
    (info.github
      ? "已连接 GitHub，发布前请检查隐私。"
      : "GitHub 未连接，提案只保存在本服。");
  button(tools, "刷新", () => location.reload());
  const code = document.createElement("p");
  button(
    tools,
    "生成单次邀请",
    async () =>
      (code.textContent = "7 天内有效　" + (await api("invite", {})).code),
  );
  tools.append(code);
  for (const row of await api("ideas")) {
    const a = document.createElement("article"),
      b = document.createElement("b"),
      p = document.createElement("p");
    b.textContent = row.title + "　♥ " + row.votes;
    p.textContent = row.body + "\n" + row.coords + "　·　" + row.name;
    a.append(b, p);
    if (row.issue) {
      const l = document.createElement("a");
      l.href = "https://github.com/ZhangNy301/OurWorld/issues/" + row.issue;
      l.textContent = "GitHub #" + row.issue;
      a.append(l);
    } else if (info.github)
      button(a, "发布至公开仓库", async () => {
        if (
          confirm(
            "公开发布标题、正文和坐标到 ZhangNy301/OurWorld？所有人都能看到，请先确认无个人信息。",
          )
        ) {
          await api("publish", { id: row.id });
          location.reload();
        }
      });
    $("rows").append(a);
  }
}
main().catch((e) => (status.textContent = e.message));
