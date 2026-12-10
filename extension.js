import Gio from 'gi://Gio';
import GLib from 'gi://GLib';
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

// Every rule of stylesheet.css is scoped to this class, set on the stage group
// that contains both the top bar and the dock.
const STYLE_CLASS = 'light-bars';

const INTERFACE_SCHEMA = 'org.gnome.desktop.interface';
const DARK_SUFFIX = '-dark';
// Ubuntu's Appearance panel switches these two along with color-scheme.
const THEME_KEYS = ['gtk-theme', 'icon-theme'];

// gnome-settings-daemon computes sunrise and sunset from the location, as
// fractional local hours, whether Night Light is on or not.
const COLOR_BUS_NAME = 'org.gnome.SettingsDaemon.Color';
const COLOR_OBJECT_PATH = '/org/gnome/SettingsDaemon/Color';
const CHECK_INTERVAL_SECONDS = 60;

// The period (day or night) the appearance was last aligned on. It lives at
// module level on purpose: the shell disables and re-enables extensions around
// the lock screen, and a manual switch must survive that until the next
// sunrise or sunset. A new session starts with null and aligns at once.
let appliedDaytime = null;

export default class LightBarsExtension extends Extension {
    enable() {
        this._settings = new Gio.Settings({schema_id: INTERFACE_SCHEMA});
        this._changedId = this._settings.connect('changed::color-scheme', () => this._syncBars());
        this._syncBars();

        this._cancellable = new Gio.Cancellable();
        Gio.DBusProxy.new_for_bus(
            Gio.BusType.SESSION, Gio.DBusProxyFlags.NONE, null,
            COLOR_BUS_NAME, COLOR_OBJECT_PATH, COLOR_BUS_NAME,
            this._cancellable, (_source, result) => {
                try {
                    this._colorProxy = Gio.DBusProxy.new_for_bus_finish(result);
                } catch (error) {
                    if (!error.matches(Gio.IOErrorEnum, Gio.IOErrorEnum.CANCELLED))
                        console.error(`${this.uuid}: no sunrise and sunset source`, error);
                    return;
                }
                this._followSun();
            });

        // Polling the wall clock instead of arming a timer on the next
        // transition stays correct across suspend and time zone changes.
        this._timeoutId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, CHECK_INTERVAL_SECONDS, () => {
            this._followSun();
            return GLib.SOURCE_CONTINUE;
        });
    }

    disable() {
        GLib.source_remove(this._timeoutId);
        this._timeoutId = null;
        this._cancellable.cancel();
        this._cancellable = null;
        this._colorProxy = null;
        this._settings.disconnect(this._changedId);
        this._settings = null;
        Main.uiGroup.remove_style_class_name(STYLE_CLASS);
    }

    _syncBars() {
        if (this._settings.get_string('color-scheme') === 'prefer-dark')
            Main.uiGroup.remove_style_class_name(STYLE_CLASS);
        else
            Main.uiGroup.add_style_class_name(STYLE_CLASS);
    }

    // Aligns the appearance on the sun once per sunrise and per sunset, so a
    // manual switch in between holds until the next one.
    _followSun() {
        const daytime = this._isDaytime();
        if (daytime === null || daytime === appliedDaytime)
            return;

        appliedDaytime = daytime;
        this._setAppearance(!daytime);
    }

    _isDaytime() {
        const sunrise = this._colorProxy?.get_cached_property('Sunrise')?.get_double();
        const sunset = this._colorProxy?.get_cached_property('Sunset')?.get_double();
        if (!Number.isFinite(sunrise) || !Number.isFinite(sunset) || sunrise >= sunset)
            return null;

        const now = GLib.DateTime.new_now_local();
        const hour = now.get_hour() + now.get_minute() / 60 + now.get_second() / 3600;
        return hour >= sunrise && hour < sunset;
    }

    _setAppearance(dark) {
        this._settings.set_string('color-scheme', dark ? 'prefer-dark' : 'default');

        THEME_KEYS.forEach(key => {
            const current = this._settings.get_string(key);
            if (!current.startsWith('Yaru'))
                return;

            const light = current.endsWith(DARK_SUFFIX) ? current.slice(0, -DARK_SUFFIX.length) : current;
            const wanted = dark ? `${light}${DARK_SUFFIX}` : light;
            if (wanted !== current)
                this._settings.set_string(key, wanted);
        });
    }
}
