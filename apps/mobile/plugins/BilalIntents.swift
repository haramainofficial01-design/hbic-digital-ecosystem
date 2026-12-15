import AppIntents
import Foundation

@available(iOS 16.0, *)
enum BilalPrayer: String, AppEnum {
    case fajr, sunrise, dhuhr, asr, maghrib, isha
    static var typeDisplayRepresentation: TypeDisplayRepresentation = "Prayer"
    static var caseDisplayRepresentations: [Self: DisplayRepresentation] = [
        .fajr: "Fajr", .sunrise: "Sunrise", .dhuhr: "Dhuhr",
        .asr: "Asr", .maghrib: "Maghrib", .isha: "Isha"
    ]
}

@available(iOS 16.0, *)
struct BilalNextIntent: AppIntent {
    static var title: LocalizedStringResource = "Next prayer"

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let schedule = await MasjidPrayerSnapshot.refreshedFromCanonicalSource()
        let answer = BilalAnswers.answer("next", snapshot: schedule, now: Date())
        return .result(value: answer, dialog: "\(answer)")
    }
}

@available(iOS 16.0, *)
struct BilalIqamahIntent: AppIntent {
    static var title: LocalizedStringResource = "Next iqamah"

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let schedule = await MasjidPrayerSnapshot.refreshedFromCanonicalSource()
        let answer = BilalAnswers.answer("iqamah", snapshot: schedule, now: Date())
        return .result(value: answer, dialog: "\(answer)")
    }
}

@available(iOS 16.0, *)
struct BilalFridayIntent: AppIntent {
    static var title: LocalizedStringResource = "Friday prayers"

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let schedule = await MasjidPrayerSnapshot.refreshedFromCanonicalSource()
        let answer = BilalAnswers.answer("friday", snapshot: schedule, now: Date())
        return .result(value: answer, dialog: "\(answer)")
    }
}

@available(iOS 16.0, *)
struct BilalTomorrowIntent: AppIntent {
    static var title: LocalizedStringResource = "Tomorrow’s Fajr"

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let schedule = await MasjidPrayerSnapshot.refreshedFromCanonicalSource()
        let answer = BilalAnswers.answer("tomorrow", snapshot: schedule, now: Date())
        return .result(value: answer, dialog: "\(answer)")
    }
}

@available(iOS 16.0, *)
struct BilalDailyIntent: AppIntent {
    static var title: LocalizedStringResource = "Prayer times"
    @Parameter(title: "Prayer") var prayer: BilalPrayer

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let schedule = await MasjidPrayerSnapshot.refreshedFromCanonicalSource()
        let answer = BilalAnswers.answer(prayer.rawValue, snapshot: schedule, now: Date())
        return .result(value: answer, dialog: "\(answer)")
    }
}

@available(iOS 16.0, *)
struct BilalEventIntent: AppIntent {
    static var title: LocalizedStringResource = "Upcoming event"

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let request = URLRequest(url: URL(string: "https://hbic.ca/api/content/published")!, timeoutInterval: 5)
        let response = try? await URLSession.shared.data(for: request)
        let answer = BilalAnswers.events((response?.1 as? HTTPURLResponse)?.statusCode == 200 ? response?.0 : nil)
        return .result(value: answer, dialog: "\(answer)")
    }
}

@available(iOS 16.0, *)
struct BilalHijriIntent: AppIntent {
    static var title: LocalizedStringResource = "Hijri date"

    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog {
        let schedule = await MasjidPrayerSnapshot.refreshedFromCanonicalSource()
        let answer = BilalAnswers.answer("hijri", snapshot: schedule, now: Date())
        return .result(value: answer, dialog: "\(answer)")
    }
}

@available(iOS 16.0, *)
struct BilalShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: BilalNextIntent(), phrases: [
            "When is the next prayer at \(.applicationName)",
            "\(.applicationName) next prayer"
        ], shortTitle: "Next prayer", systemImageName: "clock")
        AppShortcut(intent: BilalIqamahIntent(), phrases: [
            "When is the next iqamah at \(.applicationName)",
            "\(.applicationName) next iqamah"
        ], shortTitle: "Next iqamah", systemImageName: "bell")
        AppShortcut(intent: BilalFridayIntent(), phrases: [
            "When is Friday prayer at \(.applicationName)",
            "\(.applicationName) friday prayers",
            "When is Jummah at \(.applicationName)"
        ], shortTitle: "Friday prayers", systemImageName: "calendar")
        AppShortcut(intent: BilalTomorrowIntent(), phrases: [
            "When is Fajr tomorrow at \(.applicationName)",
            "\(.applicationName) tomorrow’s fajr"
        ], shortTitle: "Tomorrow’s Fajr", systemImageName: "sunrise")
        AppShortcut(intent: BilalEventIntent(), phrases: [
            "What is happening at \(.applicationName)"
        ], shortTitle: "Upcoming event", systemImageName: "calendar")
        AppShortcut(intent: BilalHijriIntent(), phrases: [
            "What is the Hijri date at \(.applicationName)"
        ], shortTitle: "Hijri date", systemImageName: "moon")
        AppShortcut(intent: BilalDailyIntent(), phrases: [
            "What time is \(\.$prayer) at \(.applicationName)",
            "\(.applicationName) \(\.$prayer) times"
        ], shortTitle: "Prayer times", systemImageName: "clock")
    }
}
