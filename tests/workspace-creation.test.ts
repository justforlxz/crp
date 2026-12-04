/**
 * 「创建第一个工作区」的 slug 规则（MKACG-1047）。
 *
 * 锁住三件事：
 *
 * - 名称里提不出 ASCII 字符时（纯中文名是最常见的一种）不能把中文当 slug，改用 `ws-` 加时间戳；
 * - 名称里的 ASCII 部分要留着（`桌面专业版 V25` → `v25`），转成小写、空白与符号折成连字符；
 * - 用户自己填的 slug 只认「小写字母、数字，中间可夹连字符」，中文、下划线、首尾连字符都不行。
 *
 * 时间由调用方传入，所以这些用例不依赖当前时钟。
 */

import assert from "node:assert/strict";
import test from "node:test";

import {
  FALLBACK_SLUG_PREFIX,
  generateWorkspaceSlug,
  isWorkspaceSlug,
  slugBaseFromName,
} from "../lib/auth/workspaces";

const NOW = new Date("2026-12-04T05:48:01.000Z");

test("纯中文名不生成中文 slug，退回 ws- 加时间戳", () => {
  const slug = generateWorkspaceSlug("我的工作区", NOW);

  assert.equal(slug, `${FALLBACK_SLUG_PREFIX}${NOW.getTime()}`);
  assert.match(slug, /^[a-z0-9-]+$/u);
});

test("中文名里夹着的英文与数字保留下来", () => {
  assert.equal(generateWorkspaceSlug("桌面专业版 V25", NOW), "v25");
  assert.equal(generateWorkspaceSlug("工作区 Alpha Team", NOW), "alpha-team");
});

test("纯英文名转成小写并用连字符连接", () => {
  assert.equal(generateWorkspaceSlug("Desktop Core", NOW), "desktop-core");
  assert.equal(generateWorkspaceSlug("  Security  ", NOW), "security");
});

test("名称里的符号折成一个连字符，首尾不留连字符", () => {
  assert.equal(slugBaseFromName("---Desktop ~~~ Core---"), "desktop-core");
  assert.equal(slugBaseFromName("!!!"), "");
});

test("用户填的 slug 只认小写字母、数字与中间的连字符", () => {
  assert.equal(isWorkspaceSlug("desktop-core"), true);
  assert.equal(isWorkspaceSlug("ws123"), true);
  assert.equal(isWorkspaceSlug("我的工作区"), false);
  assert.equal(isWorkspaceSlug("desktop_core"), false);
  assert.equal(isWorkspaceSlug("Desktop-Core"), false);
  assert.equal(isWorkspaceSlug("-desktop"), false);
  assert.equal(isWorkspaceSlug("desktop-"), false);
  assert.equal(isWorkspaceSlug(""), false);
});
