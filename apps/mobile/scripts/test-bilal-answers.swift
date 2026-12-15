import Foundation

@main
enum BilalAnswerTests {
    static func main() throws {
        let data = FileHandle.standardInput.readDataToEndOfFile()
        struct Envelope: Decodable { let snapshot: MasjidPrayerSnapshot }
        let s = try JSONDecoder().decode(Envelope.self, from: data).snapshot
        func answer(_ key: String, _ date: Date) -> String {
            BilalAnswers.answer(key, snapshot: s, now: date)
        }
        let first = s.prayers.first { $0.key == "fajr" }!
        let before = first.adhanDateValue!.addingTimeInterval(-60)
        precondition(answer("next", before).contains(first.adhan))
        precondition(answer("iqamah", before).contains(first.iqamah!))
        precondition(answer("next", first.adhanDateValue!).contains(first.iqamah!))
        precondition(!answer("next", first.iqamahDateValue!).contains("Fajr"))
        precondition(!answer("sunrise", before).contains("Iqamah"))
        precondition(answer("next", s.expiresAtValue!) == BilalAnswers.unavailable)
        precondition(BilalAnswers.answer("next", snapshot: nil, now: before) == BilalAnswers.unavailable)
        precondition(BilalAnswers.events(nil).contains("Check Events"))
        if let path = CommandLine.arguments.dropFirst().first { print(BilalAnswers.events(try Data(contentsOf: URL(fileURLWithPath: path)))) }
        for key in ["next", "iqamah", "tomorrow", "friday", "hijri"] {
            print(answer(key, Date()))
        }
    }
}
