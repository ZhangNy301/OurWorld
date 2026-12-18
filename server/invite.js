import { storage } from "./store.js";
const store = storage(),
  count = Number(process.argv[2] || 1);
if (!Number.isInteger(count) || count < 1 || count > 50)
  throw Error("用法 npm run invite -- 5 [--admin]");
for (let i = 0; i < count; i++)
  console.log(store.invite(process.argv.includes("--admin")));
store.db.close();
