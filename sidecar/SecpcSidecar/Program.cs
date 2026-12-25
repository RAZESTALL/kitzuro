using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Security.Principal;
using System.Text.Json;
using LibreHardwareMonitor.Hardware;

namespace SecpcSidecar;

internal class Program
{
    private static readonly DateTime StartTime = DateTime.UtcNow;

    private static readonly JsonSerializerOptions JsonOptions = new()
    {
        WriteIndented = false
    };

    private static Computer? _computer;

    private static readonly UpdateVisitor Visitor = new();

    private static int Main(string[] args)
    {
        try
        {
            _computer = new Computer
            {
                IsCpuEnabled = true,
                IsGpuEnabled = true,
                IsMemoryEnabled = true,
                IsStorageEnabled = true,
                IsMotherboardEnabled = true,
                IsNetworkEnabled = false,
                IsControllerEnabled = false
            };

            _computer.Open();

            Log("LibreHardwareMonitor initialized.");

            RunLoop();

            return 0;
        }
        catch (Exception ex)
        {
            Log($"Fatal error: {ex}");
            return 1;
        }
        finally
        {
            try
            {
                _computer?.Close();
                Log("LibreHardwareMonitor closed.");
            }
            catch (Exception ex)
            {
                Log($"Shutdown error: {ex.Message}");
            }
        }
    }

    private static void RunLoop()
    {
        while (true)
        {
            string? line = Console.ReadLine();

            if (line == null)
                break;

            try
            {
                string command = string.IsNullOrWhiteSpace(line)
                    ? "snapshot"
                    : ReadCommand(line);

                if (command != "ping")
                    _computer!.Accept(Visitor);

                object result = command switch
                {
                    "ping" => GetPing(),
                    "snapshot" => GetSnapshot(),
                    "get_temps" => GetTemperatures(),
                    "get_loads" => GetLoads(),
                    "get_uptime" => GetUptime(),
                    "diagnostics" => GetDiagnostics(),
                    _ => new { error = $"Unknown command: {command}" }
                };

                WriteJson(result);
            }
            catch (Exception ex)
            {
                Log($"Request error: {ex}");
                WriteJson(new { error = ex.Message });
            }
        }
    }

    private static string ReadCommand(string json)
    {
        using JsonDocument document = JsonDocument.Parse(json);

        if (document.RootElement.ValueKind != JsonValueKind.Object)
            throw new JsonException("Request must be a JSON object.");

        if (!document.RootElement.TryGetProperty("cmd", out JsonElement cmd))
            return "";

        if (cmd.ValueKind != JsonValueKind.String)
            throw new JsonException("'cmd' must be a string.");

        return cmd.GetString() ?? "";
    }

    private static void WriteJson(object value)
    {
        Console.WriteLine(JsonSerializer.Serialize(value, JsonOptions));
        Console.Out.Flush();
    }

    private static void Log(string message)
    {
        Console.Error.WriteLine($"[{DateTime.UtcNow:O}] {message}");
        Console.Error.Flush();
    }

    private static object GetPing()
    {
        return new
        {
            status = "ok",
            admin = IsAdmin()
        };
    }

    private static object GetUptime()
    {
        return new
        {
            uptime = (int)(DateTime.UtcNow - StartTime).TotalSeconds
        };
    }

    private static bool IsAdmin()
    {
        try
        {
            using WindowsIdentity identity = WindowsIdentity.GetCurrent();
            WindowsPrincipal principal = new(identity);

            return principal.IsInRole(
                WindowsBuiltInRole.Administrator
            );
        }
        catch
        {
            return false;
        }
    }

    // SNAPSHOT

    private static object GetSnapshot()
    {
        Computer computer = _computer!;

        float? cpuTemp = FindBestSensor(
            computer,
            HardwareType.Cpu,
            SensorType.Temperature,
            "CPU Package", "Package", "Tctl", "Tdie", "Core"
        );

        float? gpuTemp = FindGpuSensor(
            computer,
            SensorType.Temperature,
            "GPU Core", "GPU Temperature", "Core"
        );

        float? cpuLoad = FindBestSensor(
            computer,
            HardwareType.Cpu,
            SensorType.Load,
            "CPU Total", "Total"
        );

        float? gpuLoad = FindGpuSensor(
            computer,
            SensorType.Load,
            "GPU Core", "GPU"
        );

        float? ramLoad = FindBestSensor(
            computer,
            HardwareType.Memory,
            SensorType.Load,
            "Memory"
        );

        IHardware? cpu = FindHardware(computer, HardwareType.Cpu);
        IHardware? gpu = FindGpuHardware(computer);
        IHardware? motherboard = FindHardware(
            computer,
            HardwareType.Motherboard
        );

        List<DiskInfo> disks = GetDiskData(computer);

        float? diskTemp = disks
            .Select(d => d.Temperature)
            .FirstOrDefault(value => value.HasValue);

        return new
        {
            cpu_temp = cpuTemp,
            gpu_temp = gpuTemp,
            cpu_load = cpuLoad,
            gpu_load = gpuLoad,
            ram_load = ramLoad,
            disk_temp = diskTemp,
            cpu_name = cpu?.Name ?? "",
            gpu_name = gpu?.Name ?? "",
            motherboard_name = motherboard?.Name ?? "",
            disks = disks
        };
    }

    // TEMPERATURES

    private static object GetTemperatures()
    {
        Computer computer = _computer!;

        return new
        {
            cpu = FindBestSensor(
                computer,
                HardwareType.Cpu,
                SensorType.Temperature,
                "CPU Package", "Package", "Tctl", "Tdie", "Core"
            ),

            gpu = FindGpuSensor(
                computer,
                SensorType.Temperature,
                "GPU Core", "GPU Temperature", "Core"
            )
        };
    }

    // LOADS

    private static object GetLoads()
    {
        Computer computer = _computer!;

        return new
        {
            cpu = FindBestSensor(
                computer,
                HardwareType.Cpu,
                SensorType.Load,
                "CPU Total", "Total"
            ),

            gpu = FindGpuSensor(
                computer,
                SensorType.Load,
                "GPU Core", "GPU"
            ),

            ram = FindBestSensor(
                computer,
                HardwareType.Memory,
                SensorType.Load,
                "Memory"
            )
        };
    }

    // DIAGNOSTICS

    private static object GetDiagnostics()
    {
        Computer computer = _computer!;

        var result = new List<object>();

        foreach (IHardware root in computer.Hardware)
        {
            foreach (IHardware hardware in GetHardwareTree(root))
            {
                var sensors = hardware.Sensors.Select(sensor => new
                {
                    name = sensor.Name,
                    type = sensor.SensorType.ToString(),
                    value = sensor.Value,
                    identifier = sensor.Identifier.ToString()
                }).ToList();

                result.Add(new
                {
                    hardware = hardware.Name,
                    hardware_type = hardware.HardwareType.ToString(),
                    sensors
                });
            }
        }

        return new
        {
            admin = IsAdmin(),
            hardware = result
        };
    }

    // HARDWARE ENUMERATION

    private static IEnumerable<IHardware> GetHardwareTree(
        IHardware hardware)
    {
        yield return hardware;

        foreach (IHardware subHardware in hardware.SubHardware)
        {
            foreach (IHardware nested in GetHardwareTree(subHardware))
                yield return nested;
        }
    }

    private static IEnumerable<(HardwareType Type, ISensor Sensor)>
        GetAllSensors(Computer computer)
    {
        foreach (IHardware rootHardware in computer.Hardware)
        {
            foreach (IHardware hardware in GetHardwareTree(rootHardware))
            {
                foreach (ISensor sensor in hardware.Sensors)
                {
                    yield return (rootHardware.HardwareType, sensor);
                }
            }
        }
    }

    // GPU

    private static bool IsGpuType(HardwareType type)
    {
        return type == HardwareType.GpuNvidia
            || type == HardwareType.GpuAmd
            || type == HardwareType.GpuIntel;
    }

    private static IHardware? FindGpuHardware(Computer computer)
    {
        return computer.Hardware.FirstOrDefault(
            hardware => IsGpuType(hardware.HardwareType)
        );
    }

    private static float? FindGpuSensor(
        Computer computer,
        SensorType sensorType,
        params string[] keywords)
    {
        var sensors = GetAllSensors(computer)
            .Where(item =>
                IsGpuType(item.Type) &&
                item.Sensor.SensorType == sensorType &&
                item.Sensor.Value.HasValue
            )
            .Select(item => item.Sensor)
            .ToList();

        return FindByKeywords(sensors, keywords);
    }

    // GENERAL SENSOR SEARCH

    private static float? FindBestSensor(
        Computer computer,
        HardwareType hardwareType,
        SensorType sensorType,
        params string[] keywords)
    {
        var sensors = GetAllSensors(computer)
            .Where(item =>
                item.Type == hardwareType &&
                item.Sensor.SensorType == sensorType &&
                item.Sensor.Value.HasValue
            )
            .Select(item => item.Sensor)
            .ToList();

        return FindByKeywords(sensors, keywords);
    }

    private static float? FindByKeywords(
        List<ISensor> sensors,
        string[] keywords)
    {
        foreach (string keyword in keywords)
        {
            ISensor? match = sensors.FirstOrDefault(sensor =>
                string.Equals(
                    sensor.Name,
                    keyword,
                    StringComparison.OrdinalIgnoreCase
                )
            );

            if (match != null)
                return match.Value;
        }

        foreach (string keyword in keywords)
        {
            ISensor? match = sensors.FirstOrDefault(sensor =>
                sensor.Name.Contains(
                    keyword,
                    StringComparison.OrdinalIgnoreCase
                )
            );

            if (match != null)
                return match.Value;
        }

        return null;
    }

    // HARDWARE LOOKUP

    private static IHardware? FindHardware(
        Computer computer,
        HardwareType type)
    {
        return computer.Hardware.FirstOrDefault(
            hardware => hardware.HardwareType == type
        );
    }

    // STORAGE

    private static List<DiskInfo> GetDiskData(Computer computer)
    {
        var result = new List<DiskInfo>();

        foreach (IHardware hardware in computer.Hardware)
        {
            if (hardware.HardwareType != HardwareType.Storage)
                continue;

            var allSensors = GetHardwareTree(hardware)
                .SelectMany(item => item.Sensors)
                .ToList();

            ISensor? temperatureSensor = allSensors.FirstOrDefault(sensor =>
                sensor.SensorType == SensorType.Temperature &&
                sensor.Value.HasValue
            );

            ISensor? usedSpaceSensor = allSensors.FirstOrDefault(sensor =>
                sensor.SensorType == SensorType.Load &&
                sensor.Value.HasValue &&
                sensor.Name.Contains(
                    "Used Space",
                    StringComparison.OrdinalIgnoreCase
                )
            );

            result.Add(new DiskInfo
            {
                Name = hardware.Name,

                Temperature = temperatureSensor?.Value,
                TemperatureSensorName = temperatureSensor?.Name ?? "",

                UsedSpace = usedSpaceSensor?.Value,
                UsedSpaceSensorName = usedSpaceSensor?.Name ?? ""
            });
        }

        return result;
    }
}

// DATA MODELS

internal sealed class DiskInfo
{
    public string Name { get; set; } = "";

    public float? Temperature { get; set; }

    public string TemperatureSensorName { get; set; } = "";

    public float? UsedSpace { get; set; }

    public string UsedSpaceSensorName { get; set; } = "";
}

// LIBREHARDWAREMONITOR UPDATE VISITOR

internal sealed class UpdateVisitor : IVisitor
{
    public void VisitComputer(IComputer computer)
    {
        computer.Traverse(this);
    }

    public void VisitHardware(IHardware hardware)
    {
        hardware.Update();

        foreach (IHardware subHardware in hardware.SubHardware)
            subHardware.Accept(this);
    }

    public void VisitSensor(ISensor sensor)
    {
    }

    public void VisitParameter(IParameter parameter)
    {
    }
}
