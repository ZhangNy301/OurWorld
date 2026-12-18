import { game, toast, postcard } from "./game.js";
import { home } from "../shared/echo.js";
import { spawn } from "../shared/world.js";
const $ = (s) => document.getElementById(s),
  offline = location.protocol === "file:" || window.OURWORLD_DEMO;
const panel = $("panel"),
  inside = $("inside");
let active,
  socket,
  user,
  seed,
  resetIsland = false;
const repo = "https://github.com/ZhangNy301/OurWorld";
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
  const answer = await r.json();
  if (!r.ok) throw Error(answer.error || "操作失败");
  return answer;
}
function local(key, value) {
  try {
    if (value !== undefined)
      localStorage.setItem("ow." + key, JSON.stringify(value));
    return JSON.parse(localStorage.getItem("ow." + key));
  } catch {
    return null;
  }
}
$("close").onclick = () => panel.close();
panel.onclose = () => {
  if (panel.open) return;
  inside.replaceChildren();
  document.activeElement.blur();
};
async function menu(mode, p, draw) {
  if (!panel.open) panel.showModal();
  $("tag").textContent = { menu: "CAMP", ideas: "WORKSHOP", map: "MAP" }[mode];
  const coords = "X " + Math.round(p.x) + "　Z " + Math.round(p.z);
  if (mode === "map") {
    inside.innerHTML =
      '<h2>岛屿地图</h2><canvas width="750" height="750" id="atlas"></canvas><p>青色为任务目标　·　橙色为营地或出口　·　' +
      coords +
      "</p>";
    draw($("atlas"), true);
    return;
  }
  if (mode === "menu") {
    inside.innerHTML =
      "<h2>探索菜单</h2><p>单击画面锁定鼠标，Esc 释放。也可用方向键环顾。<br>WASD 移动　Shift 奔跑　空格跳跃　入水自动游泳<br>风台上按空格升空，空中按住空格滑翔，W 前进。<br>E 互动　B 行囊　C 攀爬　G 集合信号　N 静音<br>J 攻击　K 格挡　Q 闪避　1 切换武器　F 暖汤<br>糯米（粉点）　Y 摸头　T 跟随或等候　X 扔球<br>P 切换画质　V 切换视角　M 地图　F8 共创　H 菜单</p><p>种子 " +
      seed +
      "　·　" +
      coords +
      '</p><button id="home">返回营地</button><button id="map">查看地图</button><button id="exit">' +
      (offline ? "切换昼夜" : "退出账号") +
      "</button>" +
      (offline ? '<button id="new">新建随机岛屿</button>' : "");
    $("home").onclick = () => {
      if (offline) home(p);
      else send({ home: true });
      panel.close();
    };
    $("map").onclick = () => menu("map", p, draw);
    $("exit").onclick = async () => {
      if (offline) {
        active.setHour($("clock").textContent.includes("☀") ? 22 : 9);
        panel.close();
      } else {
        await api("logout", {});
        location.reload();
      }
    };
    if (offline)
      $("new").onclick = () => {
        if (confirm("生成新岛屿将清空本地角色、背包和冒险进度，继续吗？")) {
          local("seed", Math.floor(Math.random() * 2147483646));
          local("pos", spawn());
          local("echo", null);
          resetIsland = true;
          location.reload();
        }
      };
    return;
  }
  inside.innerHTML =
    "<h2>共创面板</h2><p>" +
    (offline ? "试玩提案仅保存在本机。" : "提交后，营地成员可以查看和投票。") +
    "　" +
    coords +
    '</p><form id="idea"><input name="title" placeholder="想在这里加点什么？" maxlength="72" required><textarea name="body" rows="3" placeholder="描述玩法，以及你会怎样测试它…" maxlength="1500" required></textarea><button class="primary">记录提案</button></form><p id="feedback"></p><div id="list"></div>';
  const list = $("list"),
    feedback = $("feedback");
  async function refresh() {
    const rows = offline ? local("ideas") || [] : await api("ideas");
    list.replaceChildren();
    for (const row of rows) {
      const item = document.createElement("article"),
        heading = document.createElement("b"),
        desc = document.createElement("p"),
        vote = document.createElement("button"),
        link = document.createElement("a");
      heading.textContent = row.title;
      desc.textContent = row.body + "\n" + row.name + "　·　" + row.coords;
      vote.textContent = (row.mine ? "♥ " : "♡ ") + row.votes;
      vote.onclick = async () => {
        try {
          if (offline) {
            row.mine = !row.mine;
            row.votes = Number(row.mine);
            local("ideas", rows);
          } else await api("vote", { id: row.id });
          await refresh();
        } catch (e) {
          feedback.textContent = e.message;
        }
      };
      item.append(heading, desc, vote);
      if (row.issue) {
        link.href = repo + "/issues/" + row.issue;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = "GitHub #" + row.issue;
        item.append(link);
      }
      list.append(item);
    }
  }
  $("idea").onsubmit = async (e) => {
    e.preventDefault();
    const form = e.target,
      data = Object.fromEntries(new FormData(form));
    if (!data.title.trim() || !data.body.trim()) return;
    try {
      if (offline) {
        if (
          !local("ideas", [
            { ...data, coords, name: "我", votes: 0 },
            ...(local("ideas") || []),
          ])
        )
          throw Error("浏览器未允许本地保存");
      } else await api("ideas", data);
      form.reset();
      await refresh();
    } catch (err) {
      feedback.textContent = err.message;
    }
  };
  refresh().catch((e) => (feedback.textContent = e.message));
}
function send(input) {
  if (socket?.readyState === 1) socket.send(JSON.stringify(input));
}
function connect() {
  const s = (socket = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/live",
  ));
  s.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.pong !== undefined) {
      active?.ping(performance.now() - msg.pong);
      return;
    }
    if (msg.type === "hello") {
      seed = msg.seed;
      if (!active) {
        try {
          active = game({ ...msg, send, menu });
        } catch (err) {
          $("loading").textContent = err.message;
          throw err;
        }
      } else toast("已重新连接");
    } else active?.sync(msg);
  };
  s.onclose = (e) => {
    active?.disconnect();
    if (e.code === 4001 || e.code === 4003) {
      $("intro").hidden = false;
      $("loading").textContent = e.reason || "会话结束，请重新登录";
      $("auth").hidden = true;
      const retry = document.createElement("button");
      retry.className = "primary";
      retry.textContent = "重新连接";
      retry.onclick = () => location.reload();
      const exit = document.createElement("button");
      exit.textContent = "退出账号";
      exit.onclick = async () => {
        await api("logout", {});
        location.reload();
      };
      $("loading").after(retry, exit);
      return;
    }
    setTimeout(async () => {
      try {
        if (!(await api("me")).id) {
          location.reload();
          return;
        }
      } catch {}
      connect();
    }, 2400);
  };
}
async function init() {
  if (offline) {
    seed = local("seed") || 87122;
    active = game({
      seed,
      id: 1,
      state: local("pos") || spawn(),
      adventure: local("echo"),
      hour: 9.3,
      offline: true,
      send,
      menu,
    });
    function save() {
      if (resetIsland) return;
      local("pos", active.position);
      local("echo", active.adventure());
    }
    setInterval(save, 2500);
    window.addEventListener("pagehide", save);
    return;
  }
  user = await api("me");
  if (user.id) connect();
  else {
    $("auth").hidden = false;
    requestAnimationFrame(() => postcard());
    $("loading").textContent = "使用已有账号登录，或凭邀请码首次加入。";
    $("auth").onsubmit = async (e) => {
      e.preventDefault();
      try {
        await api("login", Object.fromEntries(new FormData(e.target)));
        location.reload();
      } catch (err) {
        $("authError").textContent = err.message;
      }
    };
  }
}
init().catch((e) => ($("loading").textContent = "无法进入世界 · " + e.message));
