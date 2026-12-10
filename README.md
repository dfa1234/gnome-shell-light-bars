# Light Bars

<img src="assets/icon.png" alt="" width="96" align="right">

A GNOME Shell extension for Ubuntu, published on
[extensions.gnome.org](https://extensions.gnome.org/extension/12244/light-bars/).

![Light top bar and dock in the light appearance](assets/screenshot.png)

> **Ubuntu only.** It is written for Yaru, the theme Ubuntu ships by default, and for the Ubuntu Dock. On another
> distribution or another shell theme it has no effect worth having.
>
> **It changes a system setting.** Besides recolouring the bars, it switches the light or dark appearance of the whole
> desktop at sunrise and at sunset.

- **Light bars**: Yaru keeps the top bar and the Ubuntu Dock dark even in the light appearance. Light Bars makes both
  light while the light appearance is active, with dark text, status icons, Ubuntu logo and running indicators. In the
  dark appearance it leaves the Yaru defaults untouched.
- **Follows the sun**: it switches the appearance to light at sunrise and to dark at sunset. A manual switch in
  **Settings → Appearance** holds until the next sunrise or sunset.

Written for GNOME Shell 50 on Ubuntu 26.04, with the Yaru theme and the Ubuntu Dock.

## Install

GNOME Shell loads the extension from a directory named after its UUID. Link this checkout there:

```bash
ln -s "$PWD" ~/.local/share/gnome-shell/extensions/light-bars@dfa1234
```

Register it:

```bash
extensions=$(gsettings get org.gnome.shell enabled-extensions)
case "$extensions" in
  *light-bars@dfa1234*) ;;
  *) gsettings set org.gnome.shell enabled-extensions "${extensions%]}, 'light-bars@dfa1234']" ;;
esac
```

On Wayland, GNOME Shell only discovers a new extension, and only reloads a changed `extension.js`, at sign-in: sign out
and back in. `gnome-extensions info light-bars@dfa1234` must then report the state `ACTIVE`.

## How it works

| File | Role |
| --- | --- |
| `extension.js` | Sets the `light-bars` style class on the shell's UI group while `color-scheme` is not `prefer-dark`, and aligns the appearance on the sun |
| `stylesheet.css` | The light colours, all scoped to `.light-bars`. Yaru forces its dark bars with `!important`, hence the `!important` here |

The sunrise and sunset times are the `Sunrise` and `Sunset` properties of `org.gnome.SettingsDaemon.Color` on the
session bus: `gnome-settings-daemon` computes them from the location, whether Night Light is on or not. The extension
compares them with the wall clock once a minute, which stays correct across suspend, and acts once per sunrise and per
sunset. Along with `color-scheme` it switches the `gtk-theme` and `icon-theme` Yaru variants, as Ubuntu's Appearance
panel does.

## Limits

- Tray icons that applications draw themselves are images: the extension cannot recolour them.
- The colours are tuned for Yaru; other shell themes are not handled.
- Disable it at once with `gnome-extensions disable light-bars@dfa1234`.

## License

[MIT](LICENSE)
