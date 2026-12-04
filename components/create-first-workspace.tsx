"use client";

/**
 * 「创建第一个工作区」引导（MKACG-1047）。
 *
 * 账号不属于任何工作区时，`/projects`、`/managers`、`/projects/new` 三处空态都渲染这一个组件：
 * 一个名称输入 + 一个按钮。此前三处各写一句「先请平台管理员把账号加入工作区」，而管理员也没有
 * 任何按钮可点，形成死锁；这个表单就是那个自助入口。
 *
 * 提交走 `POST /api/workspaces`，接口在同一个请求里建工作区、把创建人加成项目经理、把会话的
 * 当前工作区指向新工作区。所以这里成功后只要 `router.refresh()` 一次，服务端重新取数就落到新
 * 工作区上，不需要用户再手动切换或刷新。
 *
 * 失败文案原样显示接口返回的那一句（重名、空名、未登录），不做二次翻译 —— 换一句话说同一件事
 * 只会让用户以为是另一个问题。
 */

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { readErrorMessage } from "@/app/http-error";

export function CreateFirstWorkspace() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/workspaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (!response.ok) {
        setError(await readErrorMessage(response, "创建工作区没成功，请稍后重试。"));
        return;
      }

      // 服务端已经把这个会话的当前工作区指向新工作区，刷新一次页面数据即可。
      setName("");
      router.refresh();
    } catch {
      setError("连不上服务器，请检查网络后重试。");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="panel">
      <div className="panel-hd">
        <h2>创建第一个工作区</h2>
      </div>

      <div className="panel-bd">
        <p>
          这个账号还不属于任何工作区。先建一个自己的：建好之后你可以在里面添加项目经理、项目与软件包。
        </p>

        <form onSubmit={submit}>
          <label className="field">
            <span className="label">工作区名称</span>
            <input
              className="input"
              name="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="我的工作区"
              required
            />
            <span className="note">
              名称可以写中文；工作区的网址标识会自动生成，不用自己填。
            </span>
          </label>

          {error === null ? null : <p role="alert">{error}</p>}

          <button type="submit" className="btn btn-primary" disabled={pending}>
            {pending ? "创建中…" : "创建工作区"}
          </button>
        </form>
      </div>
    </div>
  );
}
