import Foundation

enum BilalAnswers {
    static let unavailable = "I couldn't confirm the current Calgary schedule. Please check Masjid Bilal."

    static func answer(_ key: String, snapshot s: MasjidPrayerSnapshot?, now: Date) -> String {
        guard let s, !s.isStale(at: now), s.availability != "unavailable",
              s.masjidID == "masjid-bilal-calgary", s.masjidTimeZoneIdentifier == "America/Edmonton",
              s.serviceDate == MasjidDateParser.serviceDate(now, timeZoneIdentifier: s.masjidTimeZoneIdentifier)
        else { return unavailable }

        func time(_ date: Date) -> String {
            MasjidDateParser.displayTime(date, timeZoneIdentifier: s.masjidTimeZoneIdentifier)
        }
        if key == "hijri" {
            guard let date = s.hijri, date.gregorianDate == s.serviceDate, !date.label.isEmpty else { return unavailable }
            return "Today's Hijri date at Masjid Bilal is " + date.label + "."
        }
        if key == "friday" {
            guard s.jumuahState.enabled else { return unavailable }
            let sessions = s.upcomingJumuahSessions(at: now).compactMap { session -> String? in
                guard let date = s.jumuahSessionDate(session) else { return nil }
                let suffix = session.iqamah.isEmpty ? "" : ", iqamah at " + session.iqamah
                return session.label + " khutbah at " + time(date) + suffix
            }
            return sessions.isEmpty ? unavailable : "This Friday in Calgary. " + sessions.joined(separator: ". ")
        }
        if key == "tomorrow" {
            guard let date = s.tomorrowFajrDateValue, date > now else { return unavailable }
            let iqamah = s.tomorrowFajrIqamahDateValue.map { " Iqamah at " + time($0) + "." } ?? ""
            return "Tomorrow in Calgary, Fajr Adhan is at " + time(date) + "." + iqamah
        }
        if key == "next" || key == "iqamah" {
            guard let p = s.effectiveNextPrayer(at: now) else { return unavailable }
            let day = p.date == s.tomorrowFajrDateValue ? "tomorrow" : "today"
            if key == "iqamah" || p.kind == "Iqamah" {
                guard let date = p.iqamahDate, date > now else { return "I couldn't confirm the next iqamah." }
                return "\(p.name) iqamah is at \(time(date)) \(day) in Calgary."
            }
            return "\(p.name) Adhan is at \(time(p.date)) \(day) in Calgary."
        }
        guard let p = s.prayers.first(where: { $0.key == key }), let date = p.adhanDateValue else { return unavailable }
        if key == "sunrise" { return "Sunrise in Calgary today is at " + time(date) + "." }
        let iqamah = p.iqamahDateValue.map { " Iqamah at " + time($0) + "." } ?? " Iqamah is unconfirmed."
        return "Today in Calgary, \(p.name) Adhan is at \(time(date))." + iqamah
    }

    static func events(_ data: Data?) -> String {
        struct Event: Decodable {
            let id, title, date, startTime, status: String
            let lifecycle: String?
        }
        struct Content: Decodable { let events: [Event] }
        struct Feed: Decodable { let ok: Bool; let content: Content }
        let fallback = "Check Events in Masjid Bilal for the latest programs."
        guard let data, let feed = try? JSONDecoder().decode(Feed.self, from: data), feed.ok else { return fallback }
        let items = feed.content.events.filter { $0.status == "published" && $0.lifecycle == "active" }
        return items.isEmpty ? fallback : items.prefix(3).map { $0.id == "event-quran-academy" ? $0.title : [$0.title, $0.date, $0.startTime].joined(separator: ", ") }.joined(separator: ". ")
    }
}
