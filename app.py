"""Tiny local web server for the static website."""

from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import argparse
import json
from functools import partial
from pathlib import Path
import urllib.parse


# Approximate passenger emissions in kilograms of CO2e per passenger kilometre.
EMISSION_FACTORS = {
    "car": 0.171,
    "bus": 0.105,
    "metro": 0.035,
    "train": 0.041,
    "motorcycle": 0.113,
    "active": 0.0,
}
AVERAGE_SPEED_KMH = {"car": 32, "bus": 22, "metro": 35, "train": 60, "motorcycle": 30, "active": 5}


# UK diet study values in kg CO2e per day, for the reported diet groups.
DIET_PER_DAY = {
    "plant": 2.47,
    "vegetarian": 4.16,
    "fish": 4.74,
    "low-meat": 5.37,
    "medium-meat": 7.04,
    "high-meat": 10.24,
}
ELECTRICITY_PER_KWH = 0.18
GAS_PER_KWH = 0.183
FLIGHT_PER_KM = 0.15
CLOTHING_PER_ITEM = 15
ELECTRONICS_PER_ITEM = 70
FURNITURE_PER_ITEM = 100
DWELLING_HEAT_KWH = {"flat": 5500, "attached": 8500, "detached": 12500}
INSULATION_MULTIPLIER = {"good": 0.75, "some": 1.0, "poor": 1.25, "unsure": 1.0}
HEATING_PER_KWH = {
    "gas": GAS_PER_KWH, "heat-pump": ELECTRICITY_PER_KWH / 3,
    "electric": ELECTRICITY_PER_KWH, "oil": 0.25, "other": 0.18, "unsure": 0.18,
}


def number(value, label, minimum, maximum, *, integer=False):
    if (
        type(value) not in (int, float)
        or not minimum <= value <= maximum
        or (integer and type(value) is not int)
    ):
        raise ValueError(f"{label} must be between {minimum} and {maximum}.")
    return value


def commute(data, lifestyle):
    days = number(data.get("daysPerWeek"), "Days per week", 0 if lifestyle else 1, 7, integer=True)
    if days == 0:
        return 0, [], 0, 0
    legs = data.get("legs")
    if not isinstance(legs, list) or not 1 <= len(legs) <= 4:
        raise ValueError("Add between one and four transport legs.")
    modes = [leg.get("mode") if isinstance(leg, dict) else None for leg in legs]
    if any(not isinstance(mode, str) or mode not in EMISSION_FACTORS for mode in modes):
        raise ValueError("Choose a supported transport type for every leg.")

    # Older forms sent a single duration for the whole route.
    if not lifestyle:
        total_minutes = number(data.get("oneWayMinutes"), "One-way travel time", 1, 600)
        minutes = [total_minutes / len(modes)] * len(modes)
    else:
        minutes = [number(leg.get("minutes"), "Minutes per leg", 1, 600) for leg in legs]
        total_minutes = sum(minutes)
    weekly = 2 * days * sum(
        duration / 60 * AVERAGE_SPEED_KMH[mode] * EMISSION_FACTORS[mode]
        for mode, duration in zip(modes, minutes)
    )
    return weekly, modes, days, total_minutes


def choice(data, key, options, message):
    value = data.get(key)
    if not isinstance(value, str) or value not in options:
        raise ValueError(message)
    return options[value]


def household_estimate(data, household_size):
    if "dwelling" in data:
        heat = choice(data, "dwelling", DWELLING_HEAT_KWH, "Choose a home type.")
        insulation = choice(data, "insulation", INSULATION_MULTIPLIER, "Choose an insulation option.")
        factor = choice(data, "heating", HEATING_PER_KWH, "Choose a heating option.")
        # Model space heating plus a simple allowance for shared appliances and lighting.
        electricity = 1400 + 400 * household_size
        return (heat * insulation * factor + electricity * ELECTRICITY_PER_KWH) / household_size, False

    sources = (
        (data.get("electricityKwh"), "Monthly electricity", ELECTRICITY_PER_KWH),
        (data.get("gasKwh"), "Monthly gas", GAS_PER_KWH),
    )
    usage = [number(value, label, 0, 100_000) * factor
             for value, label, factor in sources if value is not None]
    return (sum(usage) * 12 / household_size if usage else None), len(usage) != len(sources)


def flight_distance(data):
    if "shortFlights" not in data:
        return number(data.get("flightKm"), "Annual flight distance", 0, 1_000_000)
    short = number(data.get("shortFlights"), "Short return flights", 0, 200)
    long = number(data.get("longFlights"), "Long return flights", 0, 200)
    return short * 2500 + long * 12000


def estimate(data):
    lifestyle = "diet" in data
    weekly, modes, days, minutes = commute(data, lifestyle)
    if not lifestyle:
        return {
            "weeklyKg": round(weekly, 2),
            "annualKg": round(weekly * 52, 1),
            "annualTonnes": round(weekly * 52 / 1000, 3),
            "legs": modes,
            "daysPerWeek": days,
            "oneWayMinutes": minutes,
        }

    diet = data.get("diet")
    if not isinstance(diet, str) or diet not in DIET_PER_DAY:
        raise ValueError("Choose the diet that best describes you.")
    household = number(data.get("householdSize"), "Household size", 1, 50, integer=True)
    home, home_partial = household_estimate(data, household)
    flights = flight_distance(data)
    extra_car_hours = number(data.get("extraCarHours", 0), "Other weekly car hours", 0, 168)
    other_car_kg = 52 * extra_car_hours * AVERAGE_SPEED_KMH["car"] * EMISSION_FACTORS["car"]
    furniture = number(data.get("furniture", 0), "New furniture items", 0, 100, integer=True)
    clothes = number(data.get("clothes"), "New clothing items", 0, 1_000, integer=True)
    electronics = number(data.get("electronics"), "New electronic devices", 0, 100, integer=True)
    # Diet averages describe food eaten. Estimate the extra food purchased but uneaten.
    waste = number(data.get("foodWastePercent", 0), "Food waste percent", 0, 50)
    categories = {
        "food": DIET_PER_DAY[diet] * 365 / (1 - waste / 100),
        "travel": 52 * weekly + flights * FLIGHT_PER_KM + other_car_kg,
        "home": home,
        "shopping": clothes * CLOTHING_PER_ITEM + electronics * ELECTRONICS_PER_ITEM + furniture * FURNITURE_PER_ITEM,
    }
    return {
        "annualKg": round(sum(value for value in categories.values() if value is not None)),
        "categories": {key: round(value) if value is not None else None for key, value in categories.items()},
        "homePartial": home_partial,
    }


class WebsiteHandler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if urllib.parse.urlsplit(self.path).path != "/api/carbon-footprint":
            self.send_error(404)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            if length <= 0 or length > 16_384:
                self.send_json(413, {"error": "The submitted data is too large."})
                return
            data = json.loads(self.rfile.read(length).decode("utf-8"))
            if not isinstance(data, dict):
                raise ValueError("Submit the questionnaire as an object.")
            self.send_json(200, estimate(data))
        except (ValueError, UnicodeDecodeError) as error:
            self.send_json(400, {"error": str(error)})

    def send_json(self, status, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        if parsed.path == "/calculator":
            self.path = "/pages/carbon-footprint.html"
        elif parsed.path == "/api/carbon-footprint":
            self.send_json(405, {"error": "Use POST to calculate an estimate."})
            return
        super().do_GET()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Run the Ardazonology local website.")
    parser.add_argument("--port", type=int, default=8000)
    address = ("127.0.0.1", parser.parse_args().port)
    print(f"Website running at http://{address[0]}:{address[1]}")
    print("Press Ctrl+C to stop the server.")
    handler = partial(WebsiteHandler, directory=Path(__file__).resolve().parent)
    with ThreadingHTTPServer(address, handler) as server:
        server.serve_forever()
