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

// Test stand-in for gnome-shell's misc/params.js

/**
 * @param {object} params caller provided parameters
 * @param {object} defaults default values for the accepted parameters
 * @param {boolean} allowExtras whether parameters missing in defaults are accepted
 * @returns {object} the defaults overridden by params
 */
export function parse(params = {}, defaults, allowExtras = false) {
    if (!allowExtras) {
        const unknown = Object.keys(params).find(p => !(p in defaults));
        if (unknown)
            throw new Error(`Unrecognized parameter "${unknown}"`);
    }

    return {...defaults, ...params};
}
