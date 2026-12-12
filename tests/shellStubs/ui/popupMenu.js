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

// Test stand-in for gnome-shell's ui/popupMenu.js: only what is read when the
// extension modules are loaded

export class PopupMenu {}
export class PopupMenuItem {}
export class PopupSubMenuMenuItem {}
export class PopupSeparatorMenuItem {}

export const Ornament = Object.freeze({
    NONE: 0,
    DOT: 1,
    CHECK: 2,
});
