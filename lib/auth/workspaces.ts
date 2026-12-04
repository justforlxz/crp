/**
 * 「当前在哪个工作区」的唯一一份选法。
 *
 * 受保护页面都要回答这个问题，规则只有一条：先认查询串点名的，再认会话里记住的，最后落到
 * 第一个可访问的工作区。最后这一步是给平台管理员用的 —— 刚注册、刚被提为平台管理员时，会话
 * 还没记住任何工作区，不该停在「先选一个工作区」的空转页上；顶栏的工作区切换仍然可用，
 * 切一下就把会话记住了。
 *
 * 这里只做选择，不读库也不读 Cookie：页面把清单与当前会话传进来，规则本身可以直接单测。
 * 同一份文件里还放着「新建工作区时 slug 怎么来」的规则（`generateWorkspaceSlug()` /
 * `isWorkspaceSlug()`）：中文名不能当 slug 这件事必须可单测，不能藏在 route handler 里。
 */

export function pickActiveWorkspace<T extends { id: string; slug: string }>(
  workspaces: readonly T[],
  input: {
    /** 查询串里点名的 slug；没写或写了不存在的，都退回下一条规则。 */
    requestedSlug?: string | undefined;
    /** 会话里记住的工作区 ID；还没记住时为 `null`。 */
    sessionWorkspaceId: string | null;
  },
): T | null {
  const requestedSlug = input.requestedSlug ?? "";

  if (requestedSlug !== "") {
    const requested = workspaces.find((workspace) => workspace.slug === requestedSlug);

    if (requested !== undefined) {
      return requested;
    }
  }

  return (
    workspaces.find((workspace) => workspace.id === input.sessionWorkspaceId) ??
    workspaces.at(0) ??
    null
  );
}

/**
 * 是否渲染工作区切换器。
 *
 * 工作区是数据层的多租户边界，不是界面上的分组维度（MKACG-1017）：账号只属于一个工作区时
 * 没有可切换的对象，渲染一个只有一项的下拉只会把工作区名写到页面上。只有属于两个以上工作区时
 * 才出现切换器。
 *
 * 与 `pickActiveWorkspace` 同一份来源：这条规则写在五个筛选条里各写一遍，迟早有一处漏掉。
 */
export function showsWorkspaceSwitcher(workspaces: readonly unknown[]): boolean {
  return workspaces.length > 1;
}

/** 名称里一个 ASCII 字符都提不出来时（例如纯中文名）的兜底前缀，后面接时间戳。 */
export const FALLBACK_SLUG_PREFIX = "ws-";

/** 自动生成的 slug 最多取这么多字符：够区分，也不至于把整段名称塞进网址。 */
const SLUG_MAX_LENGTH = 48;

/**
 * 名称里的 ASCII 字母与数字，其余一律折成一个连字符。
 *
 * 中文名在这里会整段被折掉（`我的工作区` → 空串），这是有意的：slug 要放进网址与外部引用，
 * 不能是中文。提不出任何字符时返回空串，由 `generateWorkspaceSlug()` 补时间戳。
 */
export function slugBaseFromName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, "-")
    .replace(/^-+|-+$/gu, "")
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/u, "");
}

/**
 * 不传 slug 时按名称生成一个：优先用名称里的 ASCII 部分，提不出来就用 `ws-` 加时间戳。
 *
 * 时间由调用方传入（与 `session.ts` 同一套约定），生成结果才能单测；同一毫秒里的两次创建会
 * 得到同一个 slug，由 `workspace.slug` 的唯一索引与 409 兜住。
 */
export function generateWorkspaceSlug(name: string, now: Date): string {
  const base = slugBaseFromName(name);

  return base === "" ? `${FALLBACK_SLUG_PREFIX}${now.getTime()}` : base;
}

/**
 * 用户自己填的 slug 只认小写字母、数字，中间可夹连字符：中文、下划线、首尾连字符都不行。
 * 与自动生成的结果同一套形状，页面拼出来的 `?workspace=<slug>` 才不会出现意外的字符。
 */
export function isWorkspaceSlug(value: string): boolean {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/u.test(value);
}
