#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""把一篇「教练知识库」单知识点卡片同步到 00-知识库索引.md。

用法：
    python3 sync_index.py "<卡片文件绝对路径>" [--dir "<项目目录>"] [--dry-run]

默认项目目录：/Users/xukaiqi/Documents/Obsidian/网球🎾教学/教学分析与改进

做的事：
1. 读取卡片 frontmatter，校验必填字段（类别 / 核心问题 / 标签 / 信息来源类型 /
   验证状态 / 来源 / 出现记录 / 更新日期）和取值（类别、验证状态）。
2. 校验卡片所在文件夹名 == frontmatter 的「类别」。
3. 在 00-知识库索引.md 对应类别的表里新增 / 更新该卡片的一行：
   | [[教练知识库/<类别>/<标题>\\|<标题>]] | <核心问题> | <验证状态> | <更新日期> |
4. 如果同一张卡片出现在别的类别里（比如换类别后），移除旧类别的行。
5. 同步更新索引顶部的「> 最后更新：YYYY-MM-DD」。

退出码：0 成功（可能有 warning）；1 校验失败或文件问题。
"""

import argparse
import json
import os
import re
import sys
import tempfile
from datetime import date

DEFAULT_PROJECT_DIR = "/Users/xukaiqi/Documents/Obsidian/网球🎾教学/教学分析与改进"

CATEGORIES = [
    "技术知识研究",
    "教学问题与解释",
    "教学经验与方法",
    "待解决问题与探索",
    "教学体系与创新",
]

VALID_STATUS = ["待整理", "待验证", "已验证", "已修正", "暂不适用"]

REQUIRED_FIELDS = [
    "类别",
    "核心问题",
    "标签",
    "信息来源类型",
    "验证状态",
    "来源",
    "出现记录",
    "更新日期",
]

INDEX_HEADER = """# 教练知识库索引

> 最后更新：{today}
> 一卡一文件：每个知识点一张卡片（文件名即知识点），同一知识点跨课合并到同一张卡。本表按类别汇总全部卡片；新增 / 更新卡片后同步本表，状态与卡片 frontmatter 的「验证状态」一致。
"""

DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def parse_scalar(raw):
    raw = raw.strip()
    if len(raw) >= 2 and raw[0] == raw[-1] and raw[0] in ("'", '"'):
        raw = raw[1:-1]
    return raw


def parse_list(raw):
    raw = raw.strip()
    if not raw.startswith("["):
        return [parse_scalar(raw)] if raw else []
    if raw.endswith("]"):
        inner = raw[1:-1].strip()
    else:
        inner = raw[1:].strip()
    if not inner:
        return []
    try:
        val = json.loads("[" + inner + "]")
        if isinstance(val, list):
            return [str(x) for x in val]
    except Exception:
        pass
    # 兜底：按逗号拆（去掉每项首尾引号）
    parts = []
    buf = ""
    quote = None
    for ch in inner:
        if quote:
            buf += ch
            if ch == quote:
                quote = None
        elif ch in ("'", '"'):
            quote = ch
            buf += ch
        elif ch == ",":
            parts.append(buf)
            buf = ""
        else:
            buf += ch
    if buf.strip():
        parts.append(buf)
    return [parse_scalar(p) for p in parts if p.strip()]


def parse_frontmatter(text):
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return None, "卡片开头缺少 YAML frontmatter（第一行应为 ---）"
    end = None
    for i in range(1, len(lines)):
        if lines[i].strip() == "---":
            end = i
            break
    if end is None:
        return None, "frontmatter 没有结束的 ---"
    data = {}
    for line in lines[1:end]:
        if not line.strip() or line.lstrip().startswith("- "):
            continue
        if ":" not in line:
            continue
        key, val = line.split(":", 1)
        key = key.strip()
        val = val.strip()
        if key in ("标签", "来源", "出现记录"):
            data[key] = parse_list(val)
        else:
            data[key] = parse_scalar(val)
    data["_body"] = "\n".join(lines[end + 1:])
    return data, None


def build_row(cat, title, core_question, status, update_date):
    core = core_question.replace("|", "\\|").replace("\n", " ")
    link = f"[[教练知识库/{cat}/{title}\\|{title}]]"
    return f"| {link} | {core} | {status} | {update_date} |"


def default_index_text(today):
    out = [INDEX_HEADER.format(today=today)]
    for cat in CATEGORIES:
        out.append("")
        out.append(f"## {cat}")
        out.append("")
        out.append("（暂无卡片）")
        out.append("")
    return "\n".join(out).rstrip() + "\n"


def find_section(lines, cat):
    """返回 (heading_idx, end_idx)：end_idx 为下一个 ## 或 --- 或文件末尾。"""
    start = None
    for i, line in enumerate(lines):
        if line.strip() == f"## {cat}":
            start = i
            break
    if start is None:
        return None
    end = len(lines)
    for j in range(start + 1, len(lines)):
        s = lines[j].strip()
        if s.startswith("## ") or s == "---":
            end = j
            break
    return start, end


def remove_card_rows(lines, cat, title):
    """从指定类别 section 中移除本卡片的行；返回是否有改动。"""
    sec = find_section(lines, cat)
    if not sec:
        return False
    start, end = sec
    patterns = (
        f"[[教练知识库/{cat}/{title}\\|",
        f"[[教练知识库/{cat}/{title}]]",
    )
    removed = False
    new_lines = []
    for i, line in enumerate(lines):
        if start < i < end and any(p in line for p in patterns):
            removed = True
            continue
        new_lines.append(line)
    if removed:
        lines[:] = new_lines
        # 若该 section 已无表格行，则补「（暂无卡片）」
        sec = find_section(lines, cat)
        start, end = sec
        has_table = any(lines[k].lstrip().startswith("|") for k in range(start + 1, end))
        if not has_table:
            body_has_placeholder = any(
                lines[k].strip() == "（暂无卡片）" for k in range(start + 1, end)
            )
            if not body_has_placeholder:
                # 把 section 内容换成空行 + 占位
                lines[start + 1:end] = ["", "（暂无卡片）", ""]
    return removed


def update_index(index_path, cat, title, row, update_date):
    today = str(date.today())
    if os.path.exists(index_path):
        with open(index_path, "r", encoding="utf-8") as f:
            text = f.read()
    else:
        text = default_index_text(today)

    lines = text.splitlines()

    # 移除该卡片在其它类别里的旧行（换类别场景）
    for other in CATEGORIES:
        if other != cat:
            remove_card_rows(lines, other, title)

    sec = find_section(lines, cat)
    if sec is None:
        # 没有该类别 section：追加到末尾
        if lines and lines[-1].strip() != "":
            lines.append("")
        lines.extend([f"## {cat}", "", row, ""])
        sec = find_section(lines, cat)
    start, end = sec

    patterns = (
        f"[[教练知识库/{cat}/{title}\\|",
        f"[[教练知识库/{cat}/{title}]]",
    )
    replaced = False
    for i in range(start + 1, end):
        if any(p in lines[i] for p in patterns):
            lines[i] = row
            replaced = True
            break

    if not replaced:
        # 找 section 内的表格
        table_lines = [i for i in range(start + 1, end) if lines[i].lstrip().startswith("|")]
        if table_lines:
            insert_at = table_lines[-1] + 1
            lines.insert(insert_at, row)
        else:
            # 替换占位 / 空 section
            placeholder_idx = None
            for i in range(start + 1, end):
                if lines[i].strip() == "（暂无卡片）":
                    placeholder_idx = i
                    break
            header = "| 卡片 | 核心问题 | 状态 | 最后更新 |"
            sep = "| ---- | ---- | ---- | ---- |"
            if placeholder_idx is not None:
                lines[placeholder_idx:placeholder_idx + 1] = [header, sep, row]
            else:
                insert_at = start + 1
                lines[insert_at:insert_at] = ["", header, sep, row, ""]

    # 更新顶部最后更新日期
    new_lines = []
    old_date = None
    for line in lines:
        m = re.match(r"^>\s*最后更新：\s*(\d{4}-\d{2}-\d{2})", line)
        if m and old_date is None:
            old_date = m.group(1)
    final_date = update_date
    if old_date and DATE_RE.match(old_date) and old_date > final_date:
        final_date = old_date
    date_updated = False
    for line in lines:
        if not date_updated and re.match(r"^>\s*最后更新：", line):
            new_lines.append(f"> 最后更新：{final_date}")
            date_updated = True
        else:
            new_lines.append(line)
    if not date_updated:
        # 标题后插入一行
        insert_at = 1
        for i, line in enumerate(new_lines):
            if line.startswith("# "):
                insert_at = i + 1
                break
        new_lines.insert(insert_at, "")
        new_lines.insert(insert_at + 1, f"> 最后更新：{final_date}")

    out = "\n".join(new_lines).rstrip("\n") + "\n"
    if out == text:
        return False
    directory = os.path.dirname(index_path)
    os.makedirs(directory, exist_ok=True)
    fd, tmp = tempfile.mkstemp(prefix=".index-", suffix=".tmp", dir=directory)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(out)
        os.replace(tmp, index_path)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
    return True


def main():
    parser = argparse.ArgumentParser(description="同步一篇教练知识库卡片到 00-知识库索引.md")
    parser.add_argument("card", help="卡片 Markdown 文件绝对路径")
    parser.add_argument("--dir", default=DEFAULT_PROJECT_DIR, help="项目目录（默认是 Obsidian 教学分析与改进目录）")
    parser.add_argument("--dry-run", action="store_true", help="只校验并打印将写入的索引行，不修改文件")
    args = parser.parse_args()

    card_path = os.path.abspath(args.card)
    if not os.path.isfile(card_path):
        print(f"[错误] 找不到卡片文件：{card_path}")
        return 1

    with open(card_path, "r", encoding="utf-8") as f:
        text = f.read()

    fm, err = parse_frontmatter(text)
    if err:
        print(f"[错误] {err}")
        return 1

    errors = []
    warnings = []

    for key in REQUIRED_FIELDS:
        val = fm.get(key)
        if val is None or (isinstance(val, str) and val == "") or (isinstance(val, list) and not val):
            errors.append(f"frontmatter 缺必填字段：{key}")

    cat = fm.get("类别", "")
    if cat and cat not in CATEGORIES:
        errors.append(f"类别「{cat}」不在五类里：{' / '.join(CATEGORIES)}")

    status = fm.get("验证状态", "")
    if status and status not in VALID_STATUS:
        errors.append(f"验证状态「{status}」不合法：{' / '.join(VALID_STATUS)}")

    update_date = fm.get("更新日期", "")
    if update_date and not DATE_RE.match(update_date):
        errors.append(f"更新日期格式应为 YYYY-MM-DD，当前：{update_date}")

    channel = fm.get("来源渠道")
    if channel is not None and not isinstance(channel, str):
        channel = str(channel)

    tags = fm.get("标签", [])
    if isinstance(tags, list) and not (2 <= len(tags) <= 6):
        warnings.append(f"标签数量为 {len(tags)}，规范建议 2—6 个")

    sources = fm.get("来源", [])
    is_external = any("外部来源" in str(s) for s in sources)
    if is_external and not channel:
        warnings.append("来源里有「外部来源」，但 frontmatter 缺「来源渠道」字段")

    body = fm.get("_body", "")
    if is_external and "来源摘录" not in body:
        warnings.append("外部来源卡片正文缺少「来源摘录」区块")

    title = os.path.splitext(os.path.basename(card_path))[0]
    if len(title) > 24:
        warnings.append(f"文件名 {len(title)} 字，超过建议的 24 字")

    parent = os.path.basename(os.path.dirname(card_path))
    if cat and parent != cat:
        errors.append(f"卡片所在文件夹是「{parent}」，与 frontmatter 类别「{cat}」不一致")

    if "# " + title not in body:
        warnings.append("正文里没有找到与文件名一致的 `# 标题`")

    if errors:
        for e in errors:
            print(f"[错误] {e}")
        return 1

    for w in warnings:
        print(f"[警告] {w}")

    row = build_row(cat, title, fm.get("核心问题", ""), status, update_date)
    index_path = os.path.join(os.path.abspath(args.dir), "教练知识库", "00-知识库索引.md")

    if args.dry_run:
        print(f"[dry-run] 将同步：{card_path}")
        print(f"[dry-run] 索引：{index_path}")
        print(row)
        return 0

    changed = update_index(index_path, cat, title, row, update_date)
    if changed:
        print(f"[完成] 已同步索引：{index_path}")
        print(row)
    else:
        print(f"[完成] 索引已是最新（无需改动）：{index_path}")
        print(row)
    return 0


if __name__ == "__main__":
    sys.exit(main())