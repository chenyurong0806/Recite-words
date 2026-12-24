/**
 * pack-toy.js
 * 零依赖 B 站 Toy 一键打包脚本：
 * 自动从 index.html 解析运行期所需模块，剔除桌面端/词书/冗余备份/大字体等非必要文件，
 * 输出干净的目录与跨平台兼容 (POSIX '/' 路径 + UTF-8) 的 .zip 上传包至 dist-toy/。
 *
 * 用法：
 *   node scripts/pack-toy.js                  # 标准词迹 Toy 包（核心文件 + html2pdf 导出支持，推荐）
 *   node scripts/pack-toy.js --minimal        # 极简词迹 Toy 包（仅核心运行必需文件，不含 html2pdf 与 apple-touch-icon）
 *   node scripts/pack-toy.js --with-full-font # 额外包含 5.3MB 完整 Material Symbols 兜底字体
 *   node scripts/pack-toy.js --with-crisis    # 额外将危机合约 (crisis-contract/) 内嵌进主包
 *   node scripts/pack-toy.js --crisis-only    # 仅打包独立的「危机合约」Toy 包
 */

'use strict';

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROOT_DIR = path.resolve(__dirname, '..');
const OUT_ROOT = path.join(ROOT_DIR, 'dist-toy');

const args = new Set(process.argv.slice(2));
const isMinimal = args.has('--minimal');
const withFullFont = args.has('--with-full-font');
const withCrisis = args.has('--with-crisis');
const crisisOnly = args.has('--crisis-only');

// 读取版本号
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
const version = pkg.version || '0.0.0';

/* ==========================================================================
   纯 Node.js 标准 ZIP 生成器（零外部依赖，强制 POSIX '/' 路径与 UTF-8 标志）
   ========================================================================== */
const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
            c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
        }
        table[i] = c >>> 0;
    }
    return table;
})();

function crc32(buf) {
    let crc = 0xFFFFFFFF;
    for (let i = 0; i < buf.length; i++) {
        crc = CRC_TABLE[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
    }
    return (crc ^ 0xFFFFFFFF) >>> 0;
}

function toDosTimeDate(date) {
    const d = date instanceof Date ? date : new Date();
    const dosTime = ((d.getHours() & 0x1F) << 11) |
                    ((d.getMinutes() & 0x3F) << 5) |
                    ((d.getSeconds() >> 1) & 0x1F);
    const dosDate = (((Math.max(1980, d.getFullYear()) - 1980) & 0x7F) << 9) |
                    (((d.getMonth() + 1) & 0x0F) << 5) |
                    (d.getDate() & 0x1F);
    return { dosTime, dosDate };
}

function createZip(entries, zipPath) {
    const localParts = [];
    const centralParts = [];
    let offset = 0;

    for (const entry of entries) {
        const posixName = entry.relPath.replace(/\\/g, '/').replace(/^\/+/, '');
        const nameBuf = Buffer.from(posixName, 'utf8');
        const rawBuf = Buffer.isBuffer(entry.contentBuf)
            ? entry.contentBuf
            : fs.readFileSync(entry.absPath);
        const stat = fs.statSync(entry.absPath);
        const { dosTime, dosDate } = toDosTimeDate(stat.mtime);

        const crc = crc32(rawBuf);
        const deflated = zlib.deflateRawSync(rawBuf, { level: 9 });
        const useStore = deflated.length >= rawBuf.length;
        const dataBuf = useStore ? rawBuf : deflated;
        const method = useStore ? 0 : 8;
        const flags = 0x0800; // UTF-8 filename encoding

        // Local File Header (30 bytes + name)
        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034B50, 0);
        localHeader.writeUInt16LE(20, 4);
        localHeader.writeUInt16LE(flags, 6);
        localHeader.writeUInt16LE(method, 8);
        localHeader.writeUInt16LE(dosTime, 10);
        localHeader.writeUInt16LE(dosDate, 12);
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(dataBuf.length, 18);
        localHeader.writeUInt32LE(rawBuf.length, 22);
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28);

        localParts.push(localHeader, nameBuf, dataBuf);

        // Central Directory Header (46 bytes + name)
        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014B50, 0);
        centralHeader.writeUInt16LE(20, 4);
        centralHeader.writeUInt16LE(20, 6);
        centralHeader.writeUInt16LE(flags, 8);
        centralHeader.writeUInt16LE(method, 10);
        centralHeader.writeUInt16LE(dosTime, 12);
        centralHeader.writeUInt16LE(dosDate, 14);
        centralHeader.writeUInt32LE(crc, 16);
        centralHeader.writeUInt32LE(dataBuf.length, 20);
        centralHeader.writeUInt32LE(rawBuf.length, 24);
        centralHeader.writeUInt16LE(nameBuf.length, 28);
        centralHeader.writeUInt16LE(0, 30);
        centralHeader.writeUInt16LE(0, 32);
        centralHeader.writeUInt16LE(0, 34);
        centralHeader.writeUInt16LE(0, 36);
        centralHeader.writeUInt32LE(0, 38);
        centralHeader.writeUInt32LE(offset, 42);

        centralParts.push(centralHeader, nameBuf);
        offset += localHeader.length + nameBuf.length + dataBuf.length;
    }

    const centralDirBuf = Buffer.concat(centralParts);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054B50, 0);
    eocd.writeUInt16LE(0, 4);
    eocd.writeUInt16LE(0, 6);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(centralDirBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    eocd.writeUInt16LE(0, 20);

    fs.writeFileSync(zipPath, Buffer.concat([...localParts, centralDirBuf, eocd]));
}

/* ==========================================================================
   文件收集与校验
   ========================================================================== */
function formatSize(bytes) {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
    return `${(bytes / 1024).toFixed(1)} KB`;
}

function collectFilesRecursively(baseDir, subRelDir, excludePatterns = []) {
    const absDir = path.join(baseDir, subRelDir);
    if (!fs.existsSync(absDir)) return [];
    const results = [];
    for (const item of fs.readdirSync(absDir, { withFileTypes: true })) {
        const rel = path.posix.join(subRelDir.replace(/\\/g, '/'), item.name);
        if (excludePatterns.some(re => re.test(rel))) continue;
        const abs = path.join(absDir, item.name);
        if (item.isDirectory()) {
            results.push(...collectFilesRecursively(baseDir, rel, excludePatterns));
        } else if (item.isFile()) {
            results.push({ relPath: rel, absPath: abs });
        }
    }
    return results;
}

function extractLocalScriptsFromIndexHtml(htmlPath) {
    const html = fs.readFileSync(htmlPath, 'utf8');
    const regex = /<script\b([^>]*)\bsrc=["'](\.\/assets\/js\/[^"']+\.js)["']([^>]*)>/gi;
    const scripts = [];
    let match;
    while ((match = regex.exec(html)) !== null) {
        const attrs = `${match[1] || ''} ${match[3] || ''}`;
        // Toy 包彻底隔离 AI 模式脚本（含 hub-ai.js 与 ai-kb-manager.js）
        if (/\bdata-ai-only\b/i.test(attrs)) continue;
        const rel = match[2].replace(/^\.\//, '');
        if (!scripts.includes(rel)) scripts.push(rel);
    }
    return scripts;
}

function collectReciteToyEntries() {
    const indexPath = path.join(ROOT_DIR, 'index.html');
    const relPaths = new Set([
        'index.html',
        'assets/css/style.css',
        'assets/fonts/material-symbols-rounded-subset.woff2',
        'assets/images/icon-transparency.png'
    ]);

    // 从 index.html 自动解析全部业务与核心脚本，避免遗漏新增模块
    const htmlScripts = extractLocalScriptsFromIndexHtml(indexPath);
    if (htmlScripts.length === 0) {
        throw new Error('未能从 index.html 解析到任何 ./assets/js/*.js 脚本引用！');
    }
    htmlScripts.forEach(s => relPaths.add(s));

    // 标准模式额外包含 PDF 导出懒加载库和 apple-touch-icon
    if (!isMinimal) {
        relPaths.add('assets/lib/html2pdf.bundle.min.js');
        relPaths.add('assets/images/icon.jpg');
    }

    // 可选：完整图标字库兜底 (5.3 MB)
    if (withFullFont) {
        relPaths.add('assets/fonts/material-symbols-rounded.woff2');
    }

    const entries = [];
    for (const rel of relPaths) {
        const abs = path.join(ROOT_DIR, rel);
        if (!fs.existsSync(abs)) {
            throw new Error(`缺失必需文件: ${rel}`);
        }
        entries.push({ relPath: rel, absPath: abs });
    }

    // 可选：内嵌危机合约子目录
    if (withCrisis) {
        const crisisFiles = collectFilesRecursively(ROOT_DIR, 'crisis-contract', [
            /^crisis-contract\/reference(\/|$)/,
            /^crisis-contract\/icon-toy\.png$/
        ]);
        entries.push(...crisisFiles);
    }

    entries.sort((a, b) => a.relPath.localeCompare(b.relPath));
    return entries;
}

function collectCrisisStandaloneEntries() {
    const crisisRoot = path.join(ROOT_DIR, 'crisis-contract');
    if (!fs.existsSync(crisisRoot)) {
        throw new Error('未找到 crisis-contract 目录');
    }
    const entries = collectFilesRecursively(crisisRoot, '', [
        /^reference(\/|$)/,
        /^icon-toy\.png$/
    ]);
    // 兼容 crisis-contract/index.html 中的 ./icon-transparency.png 引用
    const hasTransparencyIcon = entries.some(e => e.relPath === 'icon-transparency.png');
    const fallbackIcon = path.join(crisisRoot, 'icon-web.png');
    if (!hasTransparencyIcon && fs.existsSync(fallbackIcon)) {
        entries.push({ relPath: 'icon-transparency.png', absPath: fallbackIcon });
    }
    entries.sort((a, b) => a.relPath.localeCompare(b.relPath));
    return entries;
}

function writeStageAndZip(bundleName, entries) {
    const stageDir = path.join(OUT_ROOT, bundleName);
    const zipFileName = `${bundleName}-v${version}.zip`;
    const zipPath = path.join(OUT_ROOT, zipFileName);

    fs.mkdirSync(OUT_ROOT, { recursive: true });
    if (fs.existsSync(stageDir)) {
        fs.rmSync(stageDir, { recursive: true, force: true });
    }
    fs.mkdirSync(stageDir, { recursive: true });

    let totalBytes = 0;
    const isReciteMainBundle = bundleName.startsWith('recite-words-toy');
    const stagedEntries = [];
    for (const entry of entries) {
        const dest = path.join(stageDir, entry.relPath);
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        if (isReciteMainBundle && entry.relPath === 'index.html') {
            // Toy 包内彻底剔除 AI 模式工作区、弹窗与 data-ai-only 脚本引用
            const orig = fs.readFileSync(entry.absPath, 'utf8');
            const stripped = orig
                .replace(/<!--\s*AI_MODE_ONLY_START\s*-->[\s\S]*?<!--\s*AI_MODE_ONLY_END\s*-->\s*/g, '')
                .replace(/[ \t]*<script\b[^>]*\bdata-ai-only\b[^>]*>\s*<\/script>\r?\n?/gi, '');
            const outBuf = Buffer.from(stripped, 'utf8');
            fs.writeFileSync(dest, outBuf);
            totalBytes += outBuf.length;
            stagedEntries.push({ ...entry, absPath: dest, contentBuf: outBuf });
        } else if (isReciteMainBundle && entry.relPath === 'assets/js/core/supabase.client.js') {
            // Toy 包内剔除 Supabase JS SDK，仅保留空占位文件确保首屏 script onload 正常完成
            const stub = Buffer.from('/* Bilibili Toy build: Supabase SDK omitted */\n', 'utf8');
            fs.writeFileSync(dest, stub);
            totalBytes += stub.length;
            stagedEntries.push({ ...entry, absPath: dest, contentBuf: stub });
        } else if (isReciteMainBundle && entry.relPath === 'assets/js/core/supabase.js') {
            // Toy 包内清空 Supabase URL 与 KEY，确保打包产物零 supabase.co 域名残留
            const orig = fs.readFileSync(entry.absPath, 'utf8');
            const stripped = orig
                .replace(/const SUPABASE_URL\s*=\s*['"][^'"]*['"];/, "const SUPABASE_URL = '';")
                .replace(/const SUPABASE_KEY\s*=\s*['"][^'"]*['"];/, "const SUPABASE_KEY = '';");
            const outBuf = Buffer.from(stripped, 'utf8');
            fs.writeFileSync(dest, outBuf);
            totalBytes += outBuf.length;
            stagedEntries.push({ ...entry, absPath: dest, contentBuf: outBuf });
        } else if (bundleName === 'crisis-contract-toy' && entry.relPath === 'js/toy-bridge.js') {
            // 危机合约 Toy 包内清空 Supabase URL 与 KEY，确保打包产物零 supabase.co 域名残留
            const orig = fs.readFileSync(entry.absPath, 'utf8');
            const stripped = orig
                .replace(/const SUPABASE_URL\s*=\s*['"][^'"]*['"];/, "const SUPABASE_URL = '';")
                .replace(/const SUPABASE_KEY\s*=\s*['"][^'"]*['"];/, "const SUPABASE_KEY = '';");
            const outBuf = Buffer.from(stripped, 'utf8');
            fs.writeFileSync(dest, outBuf);
            totalBytes += outBuf.length;
            stagedEntries.push({ ...entry, absPath: dest, contentBuf: outBuf });
        } else {
            fs.copyFileSync(entry.absPath, dest);
            totalBytes += fs.statSync(entry.absPath).size;
            stagedEntries.push(entry);
        }
    }

    createZip(stagedEntries, zipPath);
    const zipBytes = fs.statSync(zipPath).size;

    console.log('');
    console.log(`========================================================`);
    console.log(`  Toy 打包完成: ${bundleName}`);
    console.log(`========================================================`);
    console.log(`  版本:       v${version}`);
    console.log(`  文件数:     ${entries.length} 个`);
    console.log(`  原始体积:   ${formatSize(totalBytes)}`);
    console.log(`  ZIP 体积:   ${formatSize(zipBytes)}`);
    console.log(`  预览目录:   ${path.relative(ROOT_DIR, stageDir)}`);
    console.log(`  上传压缩包: ${path.relative(ROOT_DIR, zipPath)}`);
    console.log(`========================================================`);
}

function main() {
    if (crisisOnly) {
        const entries = collectCrisisStandaloneEntries();
        writeStageAndZip('crisis-contract-toy', entries);
        return;
    }

    const suffix = isMinimal
        ? '-minimal'
        : (withFullFont || withCrisis ? '-full' : '');
    const entries = collectReciteToyEntries();
    writeStageAndZip(`recite-words-toy${suffix}`, entries);
}

main();
