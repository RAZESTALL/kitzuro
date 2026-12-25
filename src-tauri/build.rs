fn main() {
    println!("cargo:rerun-if-changed=windows/requireAdministrator.manifest");

    let windows = tauri_build::WindowsAttributes::new()
        .app_manifest(include_str!("windows/requireAdministrator.manifest"));

    let attributes = tauri_build::Attributes::new()
        .windows_attributes(windows);

    tauri_build::try_build(attributes)
        .expect("Не удалось выполнить сборку Tauri");
}
