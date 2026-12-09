// Ключ Google-приложения для «Подключить в один клик» вшивается при сборке из src-tauri/gcal_client.json
// (файл, скачанный в Google Cloud Console: Credentials → OAuth client «Desktop app» → Download JSON).
// В репозиторий этот файл не попадает (.gitignore).
fn field(json: &str, name: &str) -> Option<String> {
    let at = json.find(&format!("\"{name}\""))?;
    let rest = &json[at + name.len() + 2..];
    let rest = &rest[rest.find(':')? + 1..];
    let start = rest.find('"')? + 1;
    let end = start + rest[start..].find('"')?;
    Some(rest[start..end].to_string())
}

fn main() {
    println!("cargo:rerun-if-changed=gcal_client.json");
    if let Ok(json) = std::fs::read_to_string("gcal_client.json") {
        if let (Some(id), Some(secret)) = (field(&json, "client_id"), field(&json, "client_secret")) {
            println!("cargo:rustc-env=GCAL_CLIENT_ID={id}");
            println!("cargo:rustc-env=GCAL_CLIENT_SECRET={secret}");
        }
    }
    tauri_build::build()
}
