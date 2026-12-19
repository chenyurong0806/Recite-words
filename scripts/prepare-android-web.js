/**
 * prepare-android-web.js
 * 零依赖 Android Web 资源 staging 脚本：
 * 将运行期所需文件复制到 www/ 目录（剔除桌面端图标、bundle 副本、reference 等非必要文件，且不复制 1.67GB 的 books/）。
 * 用法: node scripts/prepare-android-web.js
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const WWW_DIR = path.join(ROOT_DIR, 'www');

let fileCount = 0;
let totalBytes = 0;

function copyFile(src, dest) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    const stat = fs.statSync(dest);
    fileCount += 1;
    totalBytes += stat.size;
}

function copyDir(srcDir, destDir, shouldSkip) {
    if (!fs.existsSync(srcDir)) return;
    const entries = fs.readdirSync(srcDir, { withFileTypes: true });
    for (const entry of entries) {
        const srcPath = path.join(srcDir, entry.name);
        const destPath = path.join(destDir, entry.name);
        const relPath = path.relative(ROOT_DIR, srcPath).replace(/\\/g, '/');
        if (shouldSkip && shouldSkip(relPath, entry)) {
            continue;
        }
        if (entry.isDirectory()) {
            copyDir(srcPath, destPath, shouldSkip);
        } else if (entry.isFile()) {
            copyFile(srcPath, destPath);
        }
    }
}

function main() {
    console.log('[prepare-android-web] Cleaning www/ ...');
    fs.rmSync(WWW_DIR, { recursive: true, force: true });
    fs.mkdirSync(WWW_DIR, { recursive: true });

    // Core HTML & manifest
    for (const file of ['index.html', 'manifest.json']) {
        const src = path.join(ROOT_DIR, file);
        if (fs.existsSync(src)) {
            copyFile(src, path.join(WWW_DIR, file));
        }
    }

    // assets/ (skip index.bundle.js and icon.ico)
    copyDir(
        path.join(ROOT_DIR, 'assets'),
        path.join(WWW_DIR, 'assets'),
        (relPath) => {
            if (relPath === 'assets/js/index.bundle.js') return true;
            if (relPath === 'assets/images/icon.ico') return true;
            return false;
        }
    );

    // crisis-contract/ (skip reference/ and icon-toy.png)
    copyDir(
        path.join(ROOT_DIR, 'crisis-contract'),
        path.join(WWW_DIR, 'crisis-contract'),
        (relPath) => {
            if (relPath === 'crisis-contract/reference' || relPath.startsWith('crisis-contract/reference/')) return true;
            if (relPath === 'crisis-contract/icon-toy.png') return true;
            return false;
        }
    );

    const mb = (totalBytes / (1024 * 1024)).toFixed(2);
    console.log(`[prepare-android-web] Done: ${fileCount} files staged (${mb} MB) -> www/`);
}

main();
