using System.Text.Json;
using LibreHardwareMonitor.Hardware;

var computer = new Computer
{
    IsCpuEnabled = true,
    IsGpuEnabled = true,
    IsMemoryEnabled = true,
    IsMotherboardEnabled = true,
    IsStorageEnabled = true,
};

computer.Open();

while (Console.ReadLine() is not null)
{
    try
    {
        computer.Accept(new UpdateVisitor());

        float? FindTemp(HardwareType type, params string[] keywords)
        {
            var sensors = computer.Hardware
                .Where(h => h.HardwareType == type)
                .SelectMany(h => h.Sensors)
                .Where(s => s.SensorType == SensorType.Temperature && s.Value.HasValue)
                .ToArray();

            var s = sensors.FirstOrDefault(x => keywords.Any(k => x.Name.Contains(k, StringComparison.OrdinalIgnoreCase)))
                    ?? sensors.FirstOrDefault();
            return s?.Value;
        }

        float? FindLoad(HardwareType type, SensorType st)
        {
            var sensors = computer.Hardware
                .Where(h => h.HardwareType == type)
                .SelectMany(h => h.Sensors)
                .Where(s => s.SensorType == st && s.Value.HasValue)
                .ToArray();
            return sensors.FirstOrDefault()?.Value;
        }

        var cpuHw = computer.Hardware.FirstOrDefault(h => h.HardwareType == HardwareType.Cpu);
        var gpuHw = computer.Hardware.FirstOrDefault(h =>
            h.HardwareType == HardwareType.GpuNvidia || h.HardwareType == HardwareType.GpuAmd);
        var mbHw = computer.Hardware.FirstOrDefault(h => h.HardwareType == HardwareType.Motherboard);

        var cpuName = cpuHw?.Name ?? "Unknown CPU";
        var gpuName = gpuHw?.Name ?? "Unknown GPU";

        var mbName = mbHw?.Name;
        if (string.IsNullOrWhiteSpace(mbName))
            mbName = mbHw?.SubHardware.FirstOrDefault()?.Name;
        if (string.IsNullOrWhiteSpace(mbName))
            mbName = "Unknown Motherboard";

        var disks = computer.Hardware
            .Where(h => h.HardwareType == HardwareType.Storage)
            .Select(h => h.Name)
            .ToArray();

        var cpuTemp = FindTemp(HardwareType.Cpu, "Package", "Tctl", "Tdie", "Core");
        var gpuTemp = FindTemp(HardwareType.GpuNvidia, "GPU Core", "Temperature")
                   ?? FindTemp(HardwareType.GpuAmd, "GPU Core", "Temperature");
        var gpuLoad = FindLoad(HardwareType.GpuNvidia, SensorType.Load)
                   ?? FindLoad(HardwareType.GpuAmd, SensorType.Load);
        var diskTemp = FindTemp(HardwareType.Storage, "Temperature");

        var response = new
        {
            cpu_temp = cpuTemp ?? 0,
            gpu_temp = gpuTemp ?? 0,
            gpu_load = gpuLoad ?? 0,
            disk_temp = diskTemp ?? 0,
            cpu_name = cpuName,
            gpu_name = gpuName,
            motherboard_name = mbName,
            disks = disks
        };

        Console.WriteLine(JsonSerializer.Serialize(response));
        Console.Out.Flush();
    }
    catch (Exception ex)
    {
        Console.WriteLine(JsonSerializer.Serialize(new { error = ex.GetType().Name }));
        Console.Out.Flush();
    }
}

computer.Close();

sealed class UpdateVisitor : IVisitor
{
    public void VisitComputer(IComputer computer) => computer.Traverse(this);
    public void VisitHardware(IHardware hardware)
    {
        hardware.Update();
        foreach (var sub in hardware.SubHardware)
            sub.Accept(this);
    }
    public void VisitSensor(ISensor sensor) { }
    public void VisitParameter(IParameter parameter) { }
}