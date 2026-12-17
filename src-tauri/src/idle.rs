//! Seconds since the last keyboard/mouse input. 0 on non-Windows platforms.

#[cfg(windows)]
pub fn idle_seconds_impl() -> u64 {
    use windows_sys::Win32::System::SystemInformation::GetTickCount;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{GetLastInputInfo, LASTINPUTINFO};
    let mut info = LASTINPUTINFO { cbSize: std::mem::size_of::<LASTINPUTINFO>() as u32, dwTime: 0 };
    // SAFETY: info is a properly sized LASTINPUTINFO.
    let ok = unsafe { GetLastInputInfo(&mut info) };
    if ok == 0 {
        return 0;
    }
    let now = unsafe { GetTickCount() };
    (now.wrapping_sub(info.dwTime) / 1000) as u64
}

#[cfg(not(windows))]
pub fn idle_seconds_impl() -> u64 {
    0
}

#[tauri::command]
pub fn idle_seconds() -> u64 {
    idle_seconds_impl()
}

#[cfg(test)]
mod tests {
    #[test]
    fn idle_seconds_is_reasonable() {
        // Cannot control input in tests; just ensure it does not panic and is < 1 year.
        assert!(super::idle_seconds_impl() < 365 * 86_400);
    }
}
