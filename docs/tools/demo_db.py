"""Демонстрационные данные для скриншотов: python3 demo_db.py <tracker.db> [тема].

База должна быть уже создана программой (первый запуск с переменной TRACKER_DB). Всё выдумано.
Повторный запуск меняет только тему.
"""
import random
import sqlite3
import sys
from datetime import date, timedelta
from pathlib import Path

db = Path(sys.argv[1])
theme = sys.argv[2] if len(sys.argv) > 2 else "dark"
c = sqlite3.connect(db)


def setting(k, v):
    c.execute("INSERT OR REPLACE INTO settings(key, value) VALUES (?, ?)", (k, v))


setting("theme", theme)
if c.execute("SELECT count(*) FROM reports").fetchone()[0] == 0:
    for k, v in {"lang": "uk", "unit_name": "Демо-підрозділ", "notify": "0", "update_check": "0", "tray_hinted": "1"}.items():
        setting(k, v)
    rnd = random.Random(7)
    today = date.today()
    files = db.parent / "demo-files"
    files.mkdir(exist_ok=True)
    subjects = [("Списання майна", "списання"), ("Отримання пального", "ПММ"), ("Ремонт техніки", "ремонт"),
                ("Інвентаризація складу", "інвентаризація"), ("Видача засобів зв'язку", "отримання"),
                ("Заміна акумуляторів", "ремонт"), ("Отримання речового майна", "отримання")]
    services = ["РЕЧОВА", "ЗББ", "МЕДИЧНА", "ІНЖЕНЕРНА", "ПММ", "ПРОДОВОЛЬЧА"]

    def attach(name, report=None, service=None, kind="", at=today):
        p = files / name.replace("/", "-")
        p.write_text(name, encoding="utf-8")
        c.execute("INSERT INTO files(report_id, service_id, path, added_at, kind) VALUES (?,?,?,?,?)",
                  (report, service, str(p), f"{at} 10:00:00", kind))

    for i in range(32):
        age = 95 - i * 3
        sent = today - timedelta(days=max(age, 0))
        subj, tag = subjects[i % len(subjects)]
        num = str(140 + i)
        rid = c.execute("INSERT INTO reports(number, title, sent_date, note, created_at, tags) VALUES (?,?,?,'',?,?)",
                        (num, subj, str(sent), f"{sent} 09:00:00", tag)).lastrowid
        attach(f"Рапорт {num}.docx", report=rid, at=sent)
        names = rnd.sample(services, rnd.choice([2, 3, 3, 4]))
        full = age > 32 or rnd.random() < .25 and age > 8
        for pos, name in enumerate(names):
            got = sent + timedelta(days=rnd.randint(3, 11))
            ok = got <= today and (full or rnd.random() < .55)
            sid = c.execute("INSERT INTO services(report_id, name, received_date, position) VALUES (?,?,?,?)",
                            (rid, name, str(got) if ok else None, pos)).lastrowid
            if ok:
                attach(f"Відомість {num} {name}.pdf", service=sid, at=got)
        if age > 40:
            c.execute("UPDATE reports SET order_date=? WHERE id=?", (str(sent + timedelta(days=16)), rid))
            attach(f"Наказ {num}.pdf", report=rid, kind="order", at=sent + timedelta(days=16))
c.commit()
c.close()
