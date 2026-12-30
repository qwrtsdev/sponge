//! Two fingers on a touchpad. The web view of Linux makes the whole page bigger with them and tells it nothing. So the window takes
//! them first and tells the editor, which zooms only what lies below the fingers, see src/editor/pinch.ts.

use std::cell::Cell;

use gtk::{gdk, glib::Propagation, prelude::*};
use tauri::WebviewWindow;

pub fn hear(window: &WebviewWindow) -> tauri::Result<()> {
    let editor = window.clone();
    window.with_webview(move |view| {
        // the size is always told from the beginning of the gesture on, the editor wants what is new
        let last = Cell::new(1.0);
        view.inner().connect_event(move |_, event| {
            let Some(pinch) = event.downcast_ref::<gdk::EventTouchpadPinch>() else { return Propagation::Proceed };
            match pinch.as_ref().phase as i32 {
                gdk::ffi::GDK_TOUCHPAD_GESTURE_PHASE_BEGIN => last.set(1.0),
                gdk::ffi::GDK_TOUCHPAD_GESTURE_PHASE_UPDATE if pinch.scale() > 0.0 => {
                    let ((x, y), by) = (pinch.position(), pinch.scale() / last.replace(pinch.scale()));
                    let _ = editor.eval(format!("document.dispatchEvent(new CustomEvent('sponge:pinch', {{ detail: [{by}, {x}, {y}] }}))"));
                }
                // at the end the size is 1 again, which is no pinch
                _ => {}
            }
            Propagation::Stop
        });
    })
}
