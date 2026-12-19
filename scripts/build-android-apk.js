/**
 * build-android-apk.js
 * 自动解析 Android SDK 路径、写入 android/local.properties、调用 Gradle 构建 Release APK，
 * 并输出到 dist/Recite-Words-v${version}.apk，同时打印文件体积与 SHA-256 校验值。
 * 用法: node scripts/build-android-apk.js
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const ANDROID_DIR = path.join(ROOT_DIR, 'android');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
const version = pkg.version || '0.0.0';

function resolveAndroidSdk() {
    const candidates = [
        process.env.ANDROID_HOME,
        process.env.ANDROID_SDK_ROOT,
        process.platform === 'win32' && process.env.LOCALAPPDATA
            ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk')
            : null,
        process.platform === 'darwin' && process.env.HOME
            ? path.join(process.env.HOME, 'Library', 'Android', 'sdk')
            : null,
        process.platform === 'linux' && process.env.HOME
            ? path.join(process.env.HOME, 'Android', 'Sdk')
            : null
    ].filter(Boolean);

    for (const dir of candidates) {
        if (fs.existsSync(dir)) {
            return dir;
        }
    }
    return null;
}

function escapeLocalPropertyPath(p) {
    return p.replace(/\\/g, '\\\\').replace(/:/g, '\\:');
}

function sha256File(filePath) {
    const hash = crypto.createHash('sha256');
    hash.update(fs.readFileSync(filePath));
    return hash.digest('hex').toUpperCase();
}

function main() {
    if (!fs.existsSync(ANDROID_DIR)) {
        console.error('[build-android-apk] Error: android/ directory not found. Run `npx cap add android` first.');
        process.exit(1);
    }

    const sdkDir = resolveAndroidSdk();
    if (!sdkDir) {
        console.error('[build-android-apk] Error: Android SDK not found. Set ANDROID_HOME or ANDROID_SDK_ROOT.');
        process.exit(1);
    }

    const localPropsPath = path.join(ANDROID_DIR, 'local.properties');
    if (!fs.existsSync(localPropsPath)) {
        fs.writeFileSync(localPropsPath, `sdk.dir=${escapeLocalPropertyPath(sdkDir)}\n`, 'utf8');
        console.log(`[build-android-apk] Wrote android/local.properties (sdk.dir=${sdkDir})`);
    } else {
        console.log('[build-android-apk] Using existing android/local.properties');
    }

    const isWin = process.platform === 'win32';
    const gradleCmd = isWin ? path.join(ANDROID_DIR, 'gradlew.bat') : './gradlew';
    if (!isWin) {
        try { fs.chmodSync(path.join(ANDROID_DIR, 'gradlew'), 0o755); } catch (_) { }
    }

    console.log('[build-android-apk] Running Gradle assembleRelease ...');
    const env = Object.assign({}, process.env, {
        ANDROID_HOME: sdkDir,
        ANDROID_SDK_ROOT: sdkDir
    });
    const res = spawnSync(gradleCmd, ['assembleRelease'], {
        cwd: ANDROID_DIR,
        stdio: 'inherit',
        env,
        shell: isWin
    });

    if (res.status !== 0) {
        console.error(`[build-android-apk] Gradle build failed with exit code ${res.status}`);
        process.exit(res.status || 1);
    }

    const releaseDir = path.join(ANDROID_DIR, 'app', 'build', 'outputs', 'apk', 'release');
    const signedApk = path.join(releaseDir, 'app-release.apk');
    const unsignedApk = path.join(releaseDir, 'app-release-unsigned.apk');
    const srcApk = fs.existsSync(signedApk) ? signedApk : (fs.existsSync(unsignedApk) ? unsignedApk : null);

    if (!srcApk) {
        console.error(`[build-android-apk] Error: No release APK found in ${releaseDir}`);
        process.exit(1);
    }

    fs.mkdirSync(DIST_DIR, { recursive: true });
    const outName = `Recite-Words-v${version}.apk`;
    const outPath = path.join(DIST_DIR, outName);
    fs.copyFileSync(srcApk, outPath);

    const stat = fs.statSync(outPath);
    const sizeMB = (stat.size / (1024 * 1024)).toFixed(2);
    const sha256 = sha256File(outPath);
    const isUnsigned = path.basename(srcApk).includes('unsigned');

    console.log('');
    console.log('========================================');
    console.log(`[build-android-apk] Output : ${outPath}`);
    console.log(`[build-android-apk] Signed : ${isUnsigned ? 'NO (unsigned)' : 'YES'}`);
    console.log(`[build-android-apk] Size   : ${sizeMB} MB (${stat.size} bytes)`);
    console.log(`[build-android-apk] SHA256 : ${sha256}`);
    console.log('========================================');
}

main();
