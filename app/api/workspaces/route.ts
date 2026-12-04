/**
 * 工作区：清单与自助创建（MKACG-1047）。
 *
 * `GET`：平台管理员看到全部，其余账号只看到自己有成员关系的。
 *
 * `POST`：账号不属于任何工作区时的自助入口 —— 登录后自己建第一个工作区，不再等管理员分配。
 * 一次请求做完三件事：建工作区、把创建人加成工作区内的项目经理、把会话的当前工作区指向它。
 * 第三件事必须在这里做：页面拿 `session.active_workspace_id` 当「当前在哪个工作区」，少了它
 * 用户建完刷新还是停在空态上。
 *
 * 不塞任何演示数据：项目、经理、软件包、提测都留给创建人自己配。
 */
import { NextResponse } from "next/server";

import { publicWorkspace } from "@/lib/auth/dto";
import { errorJson, readJsonObject, stringField } from "@/lib/auth/http";
import { requireRole } from "@/lib/auth/server";
import {
  createWorkspaceWithOwner,
  isUniqueViolation,
  listWorkspacesForAccount,
} from "@/lib/auth/store";
import { generateWorkspaceSlug, isWorkspaceSlug } from "@/lib/auth/workspaces";

export async function GET(): Promise<NextResponse> {
  const guard = await requireRole({ scope: "account", role: "reader" });

  if (!guard.ok) {
    return guard.response;
  }

  const workspaces = await listWorkspacesForAccount(
    guard.auth.account.id,
    guard.auth.account.isPlatformAdmin,
  );

  return NextResponse.json({
    workspaces: workspaces.map((workspace) => publicWorkspace(workspace, workspace.role)),
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  const guard = await requireRole({ scope: "account", role: "reader" });

  if (!guard.ok) {
    return guard.response;
  }

  const body = await readJsonObject(request);

  if (body === null) {
    return errorJson(400, "invalid_body", "请求体必须是 JSON 对象");
  }

  const name = stringField(body, "name").trim();

  if (name === "") {
    return errorJson(400, "invalid_name", "请填写工作区名称");
  }

  // 用户填了就用用户的，没填就按名称生成。两条路都落在同一个形状上：小写字母、数字与连字符。
  const providedSlug = stringField(body, "slug").trim().toLowerCase();
  const slug = providedSlug === "" ? generateWorkspaceSlug(name, new Date()) : providedSlug;

  if (!isWorkspaceSlug(slug)) {
    return errorJson(400, "invalid_slug", "工作区标识只能用小写字母、数字与连字符");
  }

  try {
    const workspace = await createWorkspaceWithOwner({
      slug,
      name,
      ownerId: guard.auth.account.id,
      sessionId: guard.auth.sessionId,
    });

    return NextResponse.json({ workspace }, { status: 201 });
  } catch (error) {
    // 唯一索引是最终裁判：两个请求同时用同一个 slug 时，后到的那个也返回 409。
    if (isUniqueViolation(error)) {
      return errorJson(409, "slug_taken", `工作区标识「${slug}」已被占用，请换一个`);
    }

    throw error;
  }
}
