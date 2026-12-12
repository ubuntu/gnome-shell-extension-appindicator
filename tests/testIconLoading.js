#!/usr/bin/gjs -m
// This file is part of the AppIndicator/KStatusNotifierItem GNOME Shell extension
//
// This program is free software; you can redistribute it and/or
// modify it under the terms of the GNU General Public License
// as published by the Free Software Foundation; either version 2
// of the License, or (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program; if not, write to the Free Software
// Foundation, Inc., 51 Franklin Street, Fifth Floor, Boston, MA  02110-1301, USA.

// Loads named icons through the real IconActor code, from an IconThemePath
// directory as Electron/Chromium apps provide them.
//
// appIndicator.js depends on gnome-shell, so this re-runs itself with the
// gnome-shell and mutter private typelibs in the search path and with the few
// shell modules it imports replaced by the stand-ins in tests/shellStubs.
// Without gnome-shell installed the test is skipped.

import GLib from 'gi://GLib';
import Gio from 'gi://Gio';
import System from 'system';

const REEXEC_ENV = 'APPINDICATOR_TEST_SHELL_ENV';
const testFile = Gio.File.new_for_uri(import.meta.url);
const testsDir = testFile.get_parent();
const sourceDir = testsDir.get_parent();

function listDir(path) {
    try {
        const enumerator = Gio.File.new_for_path(path).enumerate_children(
            'standard::name', Gio.FileQueryInfoFlags.NONE, null);
        return [...enumerator].map(info => info.get_name());
    } catch {
        return [];
    }
}

// Returns the directories holding the St and Clutter typelibs of the same
// API version, as installed by gnome-shell and mutter, or null.
function findShellTypelibDirs() {
    const libDirs = ['/usr/lib64', '/usr/lib', '/usr/local/lib64', '/usr/local/lib'];
    listDir('/usr/lib').filter(name => name.includes('-linux-')).forEach(
        name => libDirs.push(`/usr/lib/${name}`));

    const candidates = libDirs.flatMap(libDir => listDir(libDir).filter(
        name => name === 'gnome-shell' || name.startsWith('mutter-')).map(
        name => `${libDir}/${name}`));

    const typelibVersion = (dir, namespace) => listDir(dir).map(name =>
        name.match(new RegExp(`^${namespace}-(\\d+)\\.typelib$`))).filter(
        Boolean).map(match => Number(match[1]));

    for (const shellDir of candidates) {
        for (const version of typelibVersion(shellDir, 'St').sort((a, b) => b - a)) {
            const mutterDir = candidates.find(dir =>
                typelibVersion(dir, 'Clutter').includes(version));
            if (mutterDir)
                return [shellDir, mutterDir];
        }
    }

    return null;
}

function prependPath(env, variable, dirs) {
    const current = GLib.environ_getenv(env, variable);
    return GLib.environ_setenv(env, variable,
        [...dirs, ...current ? [current] : []].join(':'), true);
}

if (!GLib.getenv(REEXEC_ENV)) {
    const typelibDirs = findShellTypelibDirs();
    if (!typelibDirs) {
        print('1..0 # SKIP gnome-shell and mutter typelibs not found');
        System.exit(0);
    }

    let env = GLib.get_environ();
    env = prependPath(env, 'GI_TYPELIB_PATH', typelibDirs);
    env = prependPath(env, 'LD_LIBRARY_PATH', typelibDirs);
    env = GLib.environ_setenv(env, 'G_RESOURCE_OVERLAYS',
        `/org/gnome/shell=${testsDir.get_child('shellStubs').get_path()}`, true);
    env = GLib.environ_setenv(env, REEXEC_ENV, '1', true);

    const launcher = new Gio.SubprocessLauncher();
    launcher.set_environ(env);
    const gjs = GLib.find_program_in_path('gjs') ?? '/usr/bin/gjs';
    const subprocess = launcher.spawnv([gjs, '-m', testFile.get_path()]);
    subprocess.wait(null);
    System.exit(subprocess.get_if_exited() ? subprocess.get_exit_status() : 1);
}

const {default: GdkPixbuf} = await import('gi://GdkPixbuf');
const {Logger} = await import('../logger.js');
const IconCache = await import('../iconCache.js');
const {IconActor} = await import('../appIndicator.js');

const [, metadataContents] = sourceDir.get_child('metadata.json').load_contents(null);
Logger.init({metadata: JSON.parse(new TextDecoder().decode(metadataContents))});

// Values of appIndicator.js' SNIconType
const ICON_TYPES = [0, 1, 2];
const NORMAL_ICON = 0;

// Chromium's StatusIconLinuxDbus names the icon after a counter and points
// IconThemePath to the directory holding it
const ICON_NAME = 'status_icon_2';
const ICON_SIZE = 24;
const ICON_SCALING = 1;

// The IconActor's own methods, to run on a plain object instead of a real
// St.Icon, which would need a stage and a running shell.
const iconActorMethods = Object.create(null);
Object.entries(Object.getOwnPropertyDescriptors(IconActor.prototype)).forEach(
    ([name, {value}]) => {
        if (typeof value === 'function' && name !== 'constructor' && name !== '_init')
            iconActorMethods[name] = value;
    });

function createActor() {
    const actor = Object.create(iconActorMethods);

    Object.assign(actor, {
        debugId: 'test-indicator',
        gicon: null,
        _iconCache: new IconCache.IconCache(),
        _cancellable: new Gio.Cancellable(),
        _loadingIcons: Object.fromEntries(ICON_TYPES.map(t => [t, new Map()])),
        get_theme_node: () => null,
    });

    return actor;
}

function writeIconFile(themePath, {empty = false} = {}) {
    const path = GLib.build_filenamev([themePath, `${ICON_NAME}.png`]);

    if (empty) {
        GLib.file_set_contents(path, '');
        return;
    }

    const pixbuf = GdkPixbuf.Pixbuf.new(GdkPixbuf.Colorspace.RGB, true, 8,
        ICON_SIZE, ICON_SIZE);
    pixbuf.fill(0x5865f2ff);
    pixbuf.savev(path, 'png', [], []);
}

function loadIcon(actor, themePath) {
    return actor._cacheOrCreateIconByName(NORMAL_ICON, ICON_SIZE, ICON_SCALING,
        ICON_NAME, themePath);
}

async function loadIconOrDescribeError(actor, themePath) {
    try {
        return await loadIcon(actor, themePath);
    } catch (e) {
        throw new Error(`loading ${ICON_NAME} failed: ${e.message}`);
    }
}

// Lets the real cache garbage collector drop icons as if their lifetime was over
function expireCachedIcons(actor) {
    const iconCache = actor._iconCache;
    iconCache._lifetime.forEach((_, id) => iconCache._lifetime.set(id, 0));
    iconCache._gc();
}

function assertIcon(gicon, what) {
    if (!(gicon instanceof Gio.Icon))
        throw new Error(`${what}: expected a Gio.Icon, got ${gicon}`);
}

function assertNoIconLoading(actor) {
    const loading = [...actor._loadingIcons[NORMAL_ICON].keys()];

    if (loading.length)
        throw new Error(`icons still marked as loading: ${loading.join(', ')}`);
}

const tests = [
    ['frees the loading slot of an icon loaded from IconThemePath', async (actor, themePath) => {
        writeIconFile(themePath);

        assertIcon(await loadIconOrDescribeError(actor, themePath), 'first load');
        assertNoIconLoading(actor);
    }],
    ['reloads an IconThemePath icon after it left the icon cache', async (actor, themePath) => {
        writeIconFile(themePath);

        assertIcon(await loadIconOrDescribeError(actor, themePath), 'first load');
        expireCachedIcons(actor);

        assertIcon(await loadIconOrDescribeError(actor, themePath), 'load after expiry');
    }],
    ['retries an IconThemePath icon that could not be read at first', async (actor, themePath) => {
        // The icon file exists but holds no image yet
        writeIconFile(themePath, {empty: true});

        try {
            await loadIcon(actor, themePath);
        } catch (e) {
            if (e.matches?.(Gio.IOErrorEnum, Gio.IOErrorEnum.PENDING))
                throw new Error(`first load was refused: ${e.message}`);
        }

        writeIconFile(themePath);
        assertIcon(await loadIconOrDescribeError(actor, themePath), 'retry');
    }],
];

async function runTests() {
    print(`1..${tests.length}`);

    let failures = 0;

    for (const [index, [name, testCase]] of tests.entries()) {
        const actor = createActor();
        const themePath = GLib.dir_make_tmp('appindicator-test-XXXXXX');

        try {
            // eslint-disable-next-line no-await-in-loop
            await testCase(actor, themePath);
            print(`ok ${index + 1} - ${name}`);
        } catch (error) {
            failures += 1;
            print(`not ok ${index + 1} - ${name}`);
            print(`# ${error.message}`);
        } finally {
            actor._iconCache.destroy();
            actor._cancellable.cancel();
            listDir(themePath).forEach(file =>
                GLib.unlink(GLib.build_filenamev([themePath, file])));
            GLib.rmdir(themePath);
        }
    }

    return failures ? 1 : 0;
}

System.exit(await runTests());
