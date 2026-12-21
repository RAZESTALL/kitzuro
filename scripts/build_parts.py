#!/usr/bin/env python3
"""
Сборка src/data/parts.json из MIT-источников (docyx).
Добавляет расширенные поля для совместимости и поиска.
"""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
OUT_PATH = ROOT / "src" / "data" / "parts.json"
DOCYX_DIR = SCRIPTS / "json"

CAT_MAP_DOCYX = {
    "cpu": "cpu", "video-card": "gpu", "gpu": "gpu", "motherboard": "motherboard",
    "memory": "ram", "ram": "ram", "internal-hard-drive": "storage",
    "external-hard-drive": "storage", "ssd": "storage", "hdd": "storage",
    "case": "case", "power-supply": "psu", "psu": "psu",
}

# Ручные дополнения для актуальных моделей 2025-2026
MANUAL_OVERRIDES = {
    # Процессоры
    "amd ryzen 5 9600x": {"socket": "AM5", "tdp_w": 65, "ram_type": "DDR5", "cores": 6, "threads": 12},
    "amd ryzen 7 9700x": {"socket": "AM5", "tdp_w": 65, "ram_type": "DDR5", "cores": 8, "threads": 16},
    "amd ryzen 7 9800x3d": {"socket": "AM5", "tdp_w": 120, "ram_type": "DDR5", "cores": 8, "threads": 16},
    "amd ryzen 9 9900x": {"socket": "AM5", "tdp_w": 120, "ram_type": "DDR5", "cores": 12, "threads": 24},
    "amd ryzen 9 9950x": {"socket": "AM5", "tdp_w": 170, "ram_type": "DDR5", "cores": 16, "threads": 32},
    "intel core ultra 5 245k": {"socket": "LGA1851", "tdp_w": 125, "ram_type": "DDR5", "cores": 14, "threads": 14},
    "intel core ultra 7 265k": {"socket": "LGA1851", "tdp_w": 125, "ram_type": "DDR5", "cores": 20, "threads": 20},
    "intel core ultra 9 285k": {"socket": "LGA1851", "tdp_w": 125, "ram_type": "DDR5", "cores": 24, "threads": 24},
    # Материнские платы
    "b650": {"socket": "AM5", "chipset": "B650", "ram_type": "DDR5", "form_factor": "ATX"},
    "b650e": {"socket": "AM5", "chipset": "B650E", "ram_type": "DDR5", "form_factor": "ATX"},
    "x670": {"socket": "AM5", "chipset": "X670", "ram_type": "DDR5", "form_factor": "ATX"},
    "x670e": {"socket": "AM5", "chipset": "X670E", "ram_type": "DDR5", "form_factor": "ATX"},
    "x870": {"socket": "AM5", "chipset": "X870", "ram_type": "DDR5", "form_factor": "ATX"},
    "x870e": {"socket": "AM5", "chipset": "X870E", "ram_type": "DDR5", "form_factor": "ATX"},
    "z790": {"socket": "LGA1700", "chipset": "Z790", "ram_type": "DDR5", "form_factor": "ATX"},
    "z890": {"socket": "LGA1851", "chipset": "Z890", "ram_type": "DDR5", "form_factor": "ATX"},
    "b760": {"socket": "LGA1700", "chipset": "B760", "ram_type": "DDR5", "form_factor": "ATX"},
    "b860": {"socket": "LGA1851", "chipset": "B860", "ram_type": "DDR5", "form_factor": "ATX"},
    # Видеокарты (TDP и VRAM для новых серий)
    "rtx 4060": {"tdp_w": 115, "vram_gb": 8, "length_mm": 240},
    "rtx 4060 ti": {"tdp_w": 160, "vram_gb": 8, "length_mm": 260},
    "rtx 4070": {"tdp_w": 200, "vram_gb": 12, "length_mm": 280},
    "rtx 4070 ti": {"tdp_w": 285, "vram_gb": 12, "length_mm": 300},
    "rtx 4070 ti super": {"tdp_w": 285, "vram_gb": 16, "length_mm": 310},
    "rtx 4080": {"tdp_w": 320, "vram_gb": 16, "length_mm": 330},
    "rtx 4080 super": {"tdp_w": 320, "vram_gb": 16, "length_mm": 340},
    "rtx 4090": {"tdp_w": 450, "vram_gb": 24, "length_mm": 360},
    "rtx 5070": {"tdp_w": 250, "vram_gb": 12, "length_mm": 300},
    "rtx 5070 ti": {"tdp_w": 300, "vram_gb": 16, "length_mm": 320},
    "rtx 5080": {"tdp_w": 360, "vram_gb": 16, "length_mm": 340},
    "rtx 5090": {"tdp_w": 575, "vram_gb": 32, "length_mm": 380},
    "rx 7600": {"tdp_w": 165, "vram_gb": 8, "length_mm": 240},
    "rx 7700 xt": {"tdp_w": 245, "vram_gb": 12, "length_mm": 280},
    "rx 7800 xt": {"tdp_w": 263, "vram_gb": 16, "length_mm": 300},
    "rx 7900 xt": {"tdp_w": 315, "vram_gb": 20, "length_mm": 330},
    "rx 7900 xtx": {"tdp_w": 355, "vram_gb": 24, "length_mm": 360},
    "rx 9070": {"tdp_w": 250, "vram_gb": 16, "length_mm": 300},
    "rx 9070 xt": {"tdp_w": 300, "vram_gb": 16, "length_mm": 320},
# Корпуса
    "nzxt h5": {"max_gpu_length": 325, "supported_ff": ["ATX", "Micro-ATX", "Mini-ITX"]},
"nzxt h7": {"max_gpu_length": 400, "supported_ff": ["ATX", "Micro-ATX", "Mini-ITX", "E-ATX"]},
"lian li o11": {"max_gpu_length": 420, "supported_ff": ["ATX", "Micro-ATX", "Mini-ITX", "E-ATX"]},
"fractal pop": {"max_gpu_length": 405, "supported_ff": ["ATX", "Micro-ATX", "Mini-ITX"]},
"corsair 4000d": {"max_gpu_length": 360, "supported_ff": ["ATX", "Micro-ATX", "Mini-ITX"]},
"corsair 5000d": {"max_gpu_length": 420, "supported_ff": ["ATX", "Micro-ATX", "Mini-ITX", "E-ATX"]},
"be quiet pure base": {"max_gpu_length": 435, "supported_ff": ["ATX", "Micro-ATX", "Mini-ITX", "E-ATX"]},
}

def slugify(text: str) -> str:
    text = str(text).lower()
    text = re.sub(r"[^a-z0-9]+", "-", text)
    return text.strip("-")

def guess_svg(category: str, name: str, vendor: str = "") -> str:
    n = name.lower()
    v = vendor.lower()
    if category == "cpu":
        return "cpu-amd" if ("amd" in n or "ryzen" in n or "amd" in v) else "cpu-intel"
    if category == "gpu":
        return "gpu-3fan" if ("3" in n and ("fan" in n or "x3" in n)) else "gpu-2fan"
    if category == "motherboard":
        return "mb-eatx" if ("eatx" in n or "x670" in n or "x870" in n) else "mb-atx"
    if category == "ram":
        return "ram-4" if ("64" in n or "32" in n or "4x" in n) else "ram-2"
    if category == "storage":
        return "hdd" if ("hdd" in n or "3.5" in n) else "ssd-m2"
    if category == "psu":
        return "psu-standard"
    if category == "case":
        return "case-mid"
    return "generic"

def extract_name(row: dict) -> str:
    if "name" in row: return str(row["name"])
    if "model" in row: return str(row["model"])
    return "Unknown"

def extract_price(row: dict) -> float | None:
    """Извлекает цену из различных форматов."""
    for key in ["price_usd", "price", "price_eur", "price_gbp"]:
        if key in row and row[key]:
            try:
                return float(row[key])
            except (ValueError, TypeError):
                continue
    return None

def apply_heuristics_and_overrides(category: str, name: str, entry: dict, row: dict):
    """Применяет ручные дополнения и эвристику."""
    name_lower = name.lower()
    
    # 1. Проверяем точные ручные дополнения
    for key, overrides in MANUAL_OVERRIDES.items():
        if key in name_lower:
            entry.update(overrides)
            break

    # 2. Базовая эвристика для полей, которые ещё не заполнены
    if category == "cpu":
        if "socket" not in entry:
            if "ryzen" in name_lower or "9000" in name_lower or "7000" in name_lower:
                entry["socket"] = "AM5"
            elif "14th" in name_lower or "13th" in name_lower or "12th" in name_lower:
                entry["socket"] = "LGA1700"
            elif "ultra" in name_lower or "15th" in name_lower:
                entry["socket"] = "LGA1851"
            else:
                entry["socket"] = "Unknown"
        if "ram_type" not in entry:
            entry["ram_type"] = "DDR5" if ("9000" in name_lower or "7000" in name_lower or "ultra" in name_lower) else "DDR4"
    
    elif category == "motherboard":
        if "socket" not in entry:
            if "b650" in name_lower or "x670" in name_lower or "x870" in name_lower:
                entry["socket"] = "AM5"
            elif "z790" in name_lower or "b760" in name_lower:
                entry["socket"] = "LGA1700"
            elif "z890" in name_lower or "b860" in name_lower:
                entry["socket"] = "LGA1851"
            else:
                entry["socket"] = "Unknown"
        if "chipset" not in entry:
            for chipset in ["X870E", "X870", "X670E", "X670", "B650E", "B650", "Z890", "Z790", "B860", "B760"]:
                if chipset.lower() in name_lower:
                    entry["chipset"] = chipset
                    break
            else:
                entry["chipset"] = "Unknown"
        if "ram_type" not in entry:
            entry["ram_type"] = "DDR5" if any(x in name_lower for x in ["b650", "x670", "x870", "z790", "z890", "b760", "b860"]) else "DDR4"
        if "form_factor" not in entry:
            if "eatx" in name_lower:
                entry["form_factor"] = "E-ATX"
            elif "micro" in name_lower or "matx" in name_lower:
                entry["form_factor"] = "Micro-ATX"
            elif "mini" in name_lower or "itx" in name_lower:
                entry["form_factor"] = "Mini-ITX"
            else:
                entry["form_factor"] = "ATX"
    
    elif category == "psu":
        if "wattage_w" not in entry:
            match = re.search(r"(\d{3})\s*w", name_lower)
            if match:
                entry["wattage_w"] = int(match.group(1))
        if "efficiency" not in entry:
            for eff in ["80+ Titanium", "80+ Platinum", "80+ Gold", "80+ Silver", "80+ Bronze"]:
                if eff.lower() in name_lower:
                    entry["efficiency"] = eff
                    break
    
    elif category == "gpu":
        if "vram_gb" not in entry:
            match = re.search(r"(\d{2})\s*gb", name_lower)
            if match:
                entry["vram_gb"] = int(match.group(1))
        if "tdp_w" not in entry:
            # Примерная оценка по серии
            if "4090" in name_lower: entry["tdp_w"] = 450
            elif "4080" in name_lower: entry["tdp_w"] = 320
            elif "4070 ti" in name_lower: entry["tdp_w"] = 285
            elif "4070" in name_lower: entry["tdp_w"] = 200
            elif "4060 ti" in name_lower: entry["tdp_w"] = 160
            elif "4060" in name_lower: entry["tdp_w"] = 115
    
    elif category == "ram":
        
        name_lower = entry["name"].lower()
    
    # Ищем DDR4/DDR5 в названии
    if "ddr5" in name_lower:
        entry["ram_type"] = "DDR5"
    elif "ddr4" in name_lower:
        entry["ram_type"] = "DDR4"
    elif "ddr3" in name_lower:
        entry["ram_type"] = "DDR3"
    
    # Если не нашли — пытаемся угадать по объёму и частоте
    if "ram_type" not in entry:
        # DDR5 обычно начинается с 4800 МГц и выше
        freq_match = re.search(r"(\d{4})\s*mhz", name_lower)
        if freq_match and int(freq_match.group(1)) >= 4800:
            entry["ram_type"] = "DDR5"
        else:
            entry["ram_type"] = "DDR4"  # дефолт для старых моделей
        if "capacity_gb" not in entry:
            match = re.search(r"(\d{2})\s*gb", name_lower)
            if match:
                entry["capacity_gb"] = int(match.group(1))
        if "speed_mtps" not in entry:
            match = re.search(r"(\d{4,5})\s*(mhz|mtps)", name_lower)
            if match:
                entry["speed_mtps"] = int(match.group(1))
        if "ram_type" not in entry:
            entry["ram_type"] = "DDR5" if "ddr5" in name_lower else ("DDR4" if "ddr4" in name_lower else "Unknown")
    
    elif category == "storage":
        if "capacity_gb" not in entry:
            match = re.search(r"(\d+)\s*tb", name_lower)
            if match:
                entry["capacity_gb"] = int(match.group(1)) * 1000
            else:
                match = re.search(r"(\d{3,4})\s*gb", name_lower)
                if match:
                    entry["capacity_gb"] = int(match.group(1))
        if "interface" not in entry:
            if "nvme" in name_lower or "m.2" in name_lower:
                entry["interface"] = "NVMe"
            elif "sata" in name_lower:
                entry["interface"] = "SATA"

                elif category == "case":
    if "max_gpu_length" not in entry:
        match = re.search(r"(\d{3})\s*mm", name_lower)
        if match:
            entry["max_gpu_length"] = int(match.group(1))
        else:
            entry["max_gpu_length"] = 350  # дефолт
    if "supported_ff" not in entry:
        entry["supported_ff"] = ["ATX", "Micro-ATX", "Mini-ITX"]

        elif category == "cpu":
    # Определяем сокет по названию
    name_lower = entry["name"].lower()
    
    # Intel: 12/13/14 поколение → LGA 1700, 10/11 → LGA 1200, 9 и ниже → LGA 1151
    if "intel" in name_lower or "core" in name_lower:
        if re.search(r"\b(14|13|12)\d{3}", name_lower):
            entry["socket"] = "LGA 1700"
        elif re.search(r"\b(11|10)\d{3}", name_lower):
            entry["socket"] = "LGA 1200"
        elif re.search(r"\b9\d{3}", name_lower):
            entry["socket"] = "LGA 1151"
    
    # AMD: Ryzen 7000/9000 → AM5, Ryzen 5000/3000 → AM4
    elif "ryzen" in name_lower:
        if re.search(r"\b(9|7)\d{3}", name_lower):
            entry["socket"] = "AM5"
        elif re.search(r"\b(5|3)\d{3}", name_lower):
            entry["socket"] = "AM4"
    
    return entry

def load_docyx():
    result = {}
    if not DOCYX_DIR.exists():
        print(f"[!] Нет папки {DOCYX_DIR}")
        return result
    for f in DOCYX_DIR.glob("*.json"):
        cat = CAT_MAP_DOCYX.get(f.stem.lower())
        if not cat:
            continue
        try:
            data = json.loads(f.read_text(encoding="utf-8"))
            if isinstance(data, list):
                result.setdefault(cat, []).extend(data)
            elif isinstance(data, dict):
                result.setdefault(cat, []).append(data)
        except Exception as e:
            print(f"[!] Ошибка чтения {f.name}: {e}")
    return result

def build():
    combined = {}
    meta = {
        "version": "2.0.0",
        "sources": [
            {"name": "docyx/pc-part-dataset", "license": "MIT", "url": "https://github.com/docyx/pc-part-dataset"},
        ],
    }

    for cat, rows in load_docyx().items():
        for row in rows:
            name = extract_name(row)
            if not name or name == "Unknown":
                continue
            
            pid = slugify(name)
            vendor = str(row.get("vendor", ""))
            model = str(row.get("model", name))
            
            entry = {
                "id": pid,
                "name": name,
                "vendor": vendor,
                "model": model,
                "svg": guess_svg(cat, name, vendor),
                "source": "docyx",
                "price_usd": extract_price(row),
            }
            
            # Добавляем совместимость и характеристики
            entry = apply_heuristics_and_overrides(cat, name, entry, row)
            
            combined.setdefault(cat, {})[pid] = entry

    cat_meta = {
        "cpu": {"title": "Процессор", "color": "#FF2E88"},
        "gpu": {"title": "Видеокарта", "color": "#9B5CFF"},
        "motherboard": {"title": "Материнская плата", "color": "#38BDF8"},
        "ram": {"title": "Оперативная память", "color": "#22C55E"},
        "storage": {"title": "Накопитель", "color": "#F5A524"},
        "psu": {"title": "Блок питания", "color": "#FF2E88"},
        "case": {"title": "Корпус", "color": "#FF2E88"},
    }

    categories = []
    for cat_id, items in combined.items():
        m = cat_meta.get(cat_id, {"title": cat_id, "color": "#FF2E88"})
        categories.append({"id": cat_id, "title": m["title"], "color": m["color"], "models": list(items.values())})

    return {"_meta": meta, "categories": categories}

if __name__ == "__main__":
    result = build()
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
    total = sum(len(c["models"]) for c in result["categories"])
    print(f"✅ Готово: {OUT_PATH} ({total} моделей, только MIT)")