import { focus, goal, distance, weather, tide, boss } from "../shared/echo.js";
import { sound } from "./sound.js";
const $ = (id) => document.getElementById(id);
const arrow = (p, s) =>
  ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"][
    ((Math.round(((Math.atan2(s.x - p.x, p.z - s.z) - p.yaw) * 4) / Math.PI) %
      8) +
      8) %
      8
  ];
export function interfaceUI(map, L, p, toast, command) {
  const music = sound();
  const el = document.createElement("div");
  el.id = "journey";
  el.innerHTML =
    '<div id="vitals"><div id="life"></div><div id="arms"></div></div><div id="crew"></div><div id="boss"></div><div id="prompt"></div><div id="climate"></div><div id="damage"></div>';
  $("hud").append(el);
  let seq = p.hero.seq,
    hp = p.hero.hp,
    lastVictory = null;
  const panel = $("panel");
  function fill() {
    const h = p.hero;
    $("inside").innerHTML =
      "<h2>旅行行囊</h2><p>鸣铁强化　" +
      h.level +
      " / 3　　潮冠　" +
      h.crowns +
      '</p><div class="stash">' +
      [
        ["焰果", h.fruit],
        ["月薄荷", h.leaf],
        ["鸣铁", h.ore],
        ["焰果暖汤", h.meal],
        ["羽箭", h.arrow],
        ["风台", p.seals.toString(2).split("1").length - 1],
      ]
        .map(([label, n]) => "<div>" + label + "<b>" + n + "</b></div>")
        .join("") +
      '</div><p>营火边按 E，用一枚焰果和一株月薄荷煮两碗汤。锻造消耗两枚鸣铁，强化剑、弓和护甲，补充八支箭。</p><button data-act="eat">饮汤 F</button><button data-act="equip">换武器 1</button><button data-act="craft">强化装备</button><p>J 或左键攻击　K 或右键举盾　Q 向前闪避<br>W + C 攀爬　G 发信号　N 静音　H 帮助<br>靠近倒地队友按 E 救援。多人游戏打开行囊时仍会受伤。</p>';
    for (const b of $("inside").querySelectorAll("[data-act]"))
      b.onclick = () => {
        command(b.dataset.act);
        panel.close();
      };
  }
  return {
    music,
    bag() {
      panel.showModal();
      $("tag").textContent = "SATCHEL";
      fill();
    },
    draw(w, party) {
      const h = p.hero,
        storm = weather(w) === "阵雨",
        target = focus(map, L, w, p, party);
      music.tick(p.cave, storm);
      if (h.seq !== seq) {
        seq = h.seq;
        if (h.msg) toast(h.msg);
        music.cue("use");
      }
      if (lastVictory !== null && lastVictory !== w.victory)
        music.cue("victory");
      lastVictory = w.victory;
      if (h.hp < hp) music.cue("hurt");
      hp = h.hp;
      $("damage").style.opacity = h.safe > 0 && hp < 100 ? 0.58 : 0;
      const [title, hint] = $("quest").children;
      const [label, desc, s] = goal(map, L, w, p);
      title.textContent =
        label + "　" + arrow(p, s) + " " + Math.round(distance(p, s)) + " m";
      if (
        !p.glide &&
        (p.cave || !map.shrines.some((s) => distance(p, s) < 3.2))
      )
        hint.textContent = desc;
      $("life").textContent =
        "♥ " +
        h.hp +
        " / 100　" +
        (h.weapon === "sword" ? "剑盾" : "弓 · " + h.arrow) +
        "　+" +
        h.level;
      $("arms").textContent = "B 行囊　1 换武器　F 汤 ×" + h.meal;
      $("crew").replaceChildren();
      for (const q of party)
        if (q !== p) {
          const row = document.createElement("div");
          row.textContent =
            (q.signal ? "◆ " : "") +
            q.name +
            "　♥ " +
            q.hero.hp +
            "　" +
            (q.cave !== p.cave
              ? q.cave
                ? "钟庭"
                : "岛上"
              : arrow(p, q) + " " + Math.round(distance(q, p)) + " m");
          $("crew").append(row);
        }
      $("prompt").textContent = !hp
        ? "等待救援 · " + Math.ceil(h.down) + " 秒后回营"
        : target
          ? "E　" + target.label
          : p.climbing
            ? "攀爬中"
            : p.guard
              ? "举盾防御"
              : p.cave
                ? "J 攻击　K 盾挡　Q 闪避　B 行囊"
                : "";
      $("climate").textContent = p.cave
        ? "沉钟庭　·　地下遗迹"
        : tide(w)
          ? "✦ 星潮　" +
            arrow(p, L.fall) +
            " " +
            Math.round(distance(p, L.fall)) +
            " m　全队补给"
          : weather(w) === "晴昼"
            ? "晴空"
            : weather(w);
      const e = boss(w);
      $("boss").textContent =
        p.cave && w.open && !e.dead
          ? "守钟者　" +
            e.hp +
            " / " +
            e.max +
            (e.marks?.length
              ? "　钟鸣 · 散开，离开脚下红圈"
              : e.wind
                ? "　⚠ 离开红圈"
                : "")
          : "";
    },
  };
}
