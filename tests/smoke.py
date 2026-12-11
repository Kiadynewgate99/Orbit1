#!/usr/bin/env python3
"""Tests d'integration Orbit de bout en bout (stdlib uniquement).

Aucun compte n'est suppose exister : seul un administrateur cree via
scripts/create-admin.php est requis, puis le test cree lui-meme un club,
un manager et des etudiants (matricules uniques horodates).

Usage :
    mysql -u root -p < database/schema.sql
    php scripts/create-admin.php ADMIN admin@univ.mg 'mot-de-passe' 'Admin'
    CLUBHUB_DB_HOST=localhost ... php -S 127.0.0.1:8099 -t .
    ORBIT_ADMIN_MATRICULE=ADMIN ORBIT_ADMIN_PASSWORD='mot-de-passe' python3 tests/smoke.py

Variables : BASE_URL (defaut http://127.0.0.1:8099), ORBIT_ADMIN_MATRICULE,
ORBIT_ADMIN_PASSWORD. Code de sortie != 0 si un test echoue.
"""
import datetime
import json
import os
import random
import sys
import time
import urllib.error
import urllib.request

BASE = os.environ.get("BASE_URL", "http://127.0.0.1:8099") + "/api/"
ADMIN_MAT = os.environ.get("ORBIT_ADMIN_MATRICULE", "")
ADMIN_PWD = os.environ.get("ORBIT_ADMIN_PASSWORD", "")
FAILED = []
SUFFIX = str(int(time.time()))[-6:] + str(random.randint(10, 99))


def call(method, path, body=None, token=None):
    req = urllib.request.Request(
        BASE + path, method=method,
        data=json.dumps(body).encode() if body is not None else None,
        headers={"Content-Type": "application/json",
                 **({"Authorization": "Bearer " + token} if token else {})})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raw = e.read() or b"{}"
        try:
            return e.code, json.loads(raw)
        except json.JSONDecodeError:
            return e.code, {"ok": False, "error": raw.decode(errors="ignore")}


def call_raw(method, path, token=None):
    req = urllib.request.Request(BASE + path, method=method,
        headers={"Authorization": "Bearer " + token} if token else {})
    try:
        with urllib.request.urlopen(req) as r:
            return r.status, r.read().decode(errors="ignore")
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode(errors="ignore")


def check(name, cond, detail=""):
    print(("PASS " if cond else "FAIL ") + name + ("" if cond else f"  -> {detail}"))
    if not cond:
        FAILED.append(name)


def login(matricule, password="secret6"):
    s, d = call("POST", "login.php", {"matricule": matricule, "password": password})
    assert s == 200, f"login {matricule} impossible ({s}): {d}"
    return d["data"]["token"]


def register(matricule, name):
    s, d = call("POST", "register.php", {
        "matricule": matricule, "name": name, "email": f"{matricule.lower()}@u.fr",
        "password": "secret6", "filiere": "L1 Info", "niveau": "L1", "hobbies": ["tech"]})
    assert s == 201, f"register {matricule} impossible ({s}): {d}"
    return d["data"]["user"], d["data"]["token"]


def main():
    if not ADMIN_MAT or not ADMIN_PWD:
        print("FAIL variables ORBIT_ADMIN_MATRICULE / ORBIT_ADMIN_PASSWORD requises")
        print("Creez l'admin: php scripts/create-admin.php ADMIN admin@univ.mg '<mdp>' 'Admin'")
        return 2

    s, d = call("GET", "index.php?route=health")
    check("health", s == 200 and d.get("ok") is True, d)

    admin = login(ADMIN_MAT, ADMIN_PWD)
    check("login admin (bootstrap)", True)

    s, d = call("POST", "clubs.php", {"name": f"Club Smoke {SUFFIX}", "category": "tech",
                                      "short_desc": "Club de test cree par smoke.py", "capacity": 50}, admin)
    check("POST /clubs admin -> 201", s == 201, d)
    club_id = d["data"]["id"]

    mgr_user, _ = register("M" + SUFFIX, "Manager Smoke")
    s, d = call("PUT", f"users.php?id={mgr_user['id']}",
                {"role": "manager", "managed_club_id": club_id}, admin)
    check("PUT /users role=manager + club", s == 200, d)
    manager = login(mgr_user["matricule"])
    s, d = call("GET", "me.php", token=manager)
    check("manager assigne au club", s == 200 and d["data"]["role"] == "manager"
          and int(d["data"]["managed_club_id"]) == club_id, d["data"])

    stu_user, _ = register("S" + SUFFIX, "Etudiant Smoke")
    student = login(stu_user["matricule"])
    stu2_user, _ = register("U" + SUFFIX, "Etudiant Deux")
    student2 = login(stu2_user["matricule"])

    s, d = call("POST", "inscriptions.php", {"club_id": club_id}, student)
    check("etudiant rejoint le club", s == 200 and d["data"].get("joined"), d)
    s, d = call("GET", f"clubs.php?id={club_id}")
    names = [m["name"] for m in (d["data"].get("members") or [])]
    check("detail club : membre present", s == 200 and "Etudiant Smoke" in names, names)

    tomorrow = (datetime.date.today() + datetime.timedelta(days=1)).isoformat()
    s, d = call("POST", "events.php", {"club_id": club_id, "title": "Atelier smoke",
                                        "type": "Atelier", "category": "CE", "date": tomorrow,
                                        "time": "10:00:00", "capacity": 1}, manager)
    check("POST /events manager -> 201", s == 201, d)
    ev_id = d["data"]["id"]

    s, d = call("POST", "presences.php", {"event_id": ev_id}, student)
    check("inscription evenement -> 201", s == 201, d)
    s, d = call("POST", "presences.php", {"event_id": ev_id}, student2)
    check("capacite atteinte -> 409", s == 409, d)
    s, d = call("POST", "presences.php", {"event_id": ev_id}, student)
    check("re-inscription idempotente", s == 200 and d["data"].get("already_registered"), d)

    s, d = call("GET", f"presences.php?event_id={ev_id}&codes=1", token=manager)
    code = next((c["code"] for c in d["data"]["codes"] if c["matricule"] == stu_user["matricule"]), None) if s == 200 else None
    check("codes de presence (manager)", code is not None, d)
    s, d = call("POST", "presences.php?action=validate_code",
                {"event_id": ev_id, "matricule": stu_user["matricule"], "code": "XXXX-XXXX"}, manager)
    check("mauvais code refuse", s in (403, 422), d)
    s, d = call("POST", "presences.php?action=validate_code",
                {"event_id": ev_id, "matricule": stu_user["matricule"], "code": code}, manager)
    check("bon code -> present", s == 200 and d["data"]["status"] == "present", d)

    s, d = call("POST", "notifications.php?broadcast=1",
                {"club_id": club_id, "title": f"Reunion {SUFFIX}", "message": "Bienvenue"}, manager)
    check("broadcast manager", s == 200 and d["data"]["recipients"] >= 1, d)
    s, d = call("GET", "notifications.php", token=student)
    check("broadcast recu par l'etudiant", any(n["title"] == f"Reunion {SUFFIX}" for n in d["data"]), d)

    s, d = call("PUT", "me.php", {"name": "Etudiant Smoke Jr"}, token=student)
    check("PUT /me", s == 200 and d["data"]["name"] == "Etudiant Smoke Jr", d)
    s, d = call("POST", "password_reset.php", {"matricule": "PERSONNE", "email": "personne@u.fr"})
    check("reset demande generique -> 200", s == 200 and d["data"].get("sent"), d)

    s, body = call_raw("GET", "export.php?format=ics", token=manager)
    check("export ICS", s == 200 and "BEGIN:VCALENDAR" in body and "Atelier smoke" in body, body[:120])

    s, d = call("GET", "stats.php")
    check("stats anonymes (agregats)", s == 200 and d["data"]["clubs_total"] >= 1, d)
    s, d = call("GET", "setup.php")
    check("setup.php web -> 403", s == 403, d)

    print(f"\n{len(FAILED)} echec(s)" if FAILED else "\nTous les tests passent.")
    return 1 if FAILED else 0


if __name__ == "__main__":
    sys.exit(main())
