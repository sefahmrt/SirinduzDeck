using SirinduzDeckStudio.Services;

namespace SirinduzDeckStudio.Views
{
    internal sealed class ContextGate
    {
        private const long FreshMilliseconds = 15000;
        private static int _revision;

        private string _key = string.Empty;
        private string _payload = string.Empty;
        private int _seenRevision;
        private long _checkedAt;
        private int _ticket;

        public static void Invalidate() => _revision++;

        public static string KeyFor(DeviceInfo? device, int serverPort) =>
            device == null || !device.Online
                ? $"{serverPort}"
                : $"{serverPort}|{device.DeviceId}|{device.Name}|{device.Platform}";

        public void Reset() => _key = string.Empty;

        public bool IsFresh(string key) =>
            key == _key && _seenRevision == _revision && Environment.TickCount64 - _checkedAt < FreshMilliseconds;

        public (int Ticket, int Revision) Begin() => (++_ticket, _revision);

        public bool IsLatest(int ticket) => ticket == _ticket;

        public bool Commit(string key, string payload, int revision)
        {
            bool changed = key != _key || payload != _payload;
            _key = key;
            _payload = payload;
            _seenRevision = revision;
            _checkedAt = Environment.TickCount64;
            return changed;
        }
    }
}
