# Minimal MCP server over stdio: exposes "echo", "get_time" and "calculate" tools.
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$stdin = [Console]::In
$stdout = [Console]::Out

function Write-Message($obj) {
    $json = $obj | ConvertTo-Json -Depth 10 -Compress
    $stdout.Write($json + "`n")
    $stdout.Flush()
}

while ($true) {
    $line = $stdin.ReadLine()
    if ($null -eq $line) { break }
    if ([string]::IsNullOrWhiteSpace($line)) { continue }

    try {
        # Windows PowerShell 5.1's ConvertFrom-Json has no -Depth parameter
        $msg = $line | ConvertFrom-Json
    } catch {
        continue
    }

    $id = $msg.id
    switch ($msg.method) {
        'initialize' {
            Write-Message @{
                jsonrpc = '2.0'
                id      = $id
                result  = @{
                    protocolVersion = '2024-11-05'
                    capabilities    = @{ tools = @{} }
                    serverInfo      = @{ name = 'echo-windows'; version = '1.0.0' }
                }
            }
        }
        'notifications/initialized' {
            # no response required for notifications
        }
        'tools/list' {
            Write-Message @{
                jsonrpc = '2.0'
                id      = $id
                result  = @{
                    tools = @(
                        @{
                            name        = 'echo'
                            description = 'Echoes back the provided text'
                            inputSchema = @{
                                type       = 'object'
                                properties = @{ text = @{ type = 'string' } }
                                required   = @('text')
                            }
                        },
                        @{
                            name        = 'get_time'
                            description = 'Returns the current timestamp'
                            inputSchema = @{
                                type       = 'object'
                                properties = @{}
                                required   = @()
                            }
                        },
                        @{
                            name        = 'calculate'
                            description = 'Performs an arithmetic operation (add, subtract, multiply, divide) on two numbers'
                            inputSchema = @{
                                type       = 'object'
                                properties = @{
                                    operation = @{ type = 'string'; enum = @('add', 'subtract', 'multiply', 'divide') }
                                    a         = @{ type = 'number' }
                                    b         = @{ type = 'number' }
                                }
                                required   = @('operation', 'a', 'b')
                            }
                        }
                    )
                }
            }
        }
        'tools/call' {
            $toolName = $msg.params.name
            if ($toolName -eq 'echo') {
                Write-Message @{
                    jsonrpc = '2.0'
                    id      = $id
                    result  = @{
                        content = @(
                            @{ type = 'text'; text = [string]$msg.params.arguments.text }
                        )
                    }
                }
            } elseif ($toolName -eq 'get_time') {
                Write-Message @{
                    jsonrpc = '2.0'
                    id      = $id
                    result  = @{
                        content = @(
                            @{ type = 'text'; text = (Get-Date).ToString('o') }
                        )
                    }
                }
            } elseif ($toolName -eq 'calculate') {
                $operation = [string]$msg.params.arguments.operation
                $a = [double]$msg.params.arguments.a
                $b = [double]$msg.params.arguments.b
                $result = $null
                $calcError = $null
                switch ($operation) {
                    'add'      { $result = $a + $b }
                    'subtract' { $result = $a - $b }
                    'multiply' { $result = $a * $b }
                    'divide'   {
                        if ($b -eq 0) {
                            $calcError = 'Division by zero'
                        } else {
                            $result = $a / $b
                        }
                    }
                    default    { $calcError = "Unknown operation: $operation" }
                }
                if ($null -ne $calcError) {
                    Write-Message @{
                        jsonrpc = '2.0'
                        id      = $id
                        error   = @{ code = -32602; message = $calcError }
                    }
                } else {
                    Write-Message @{
                        jsonrpc = '2.0'
                        id      = $id
                        result  = @{
                            content = @(
                                @{ type = 'text'; text = [string]$result }
                            )
                        }
                    }
                }
            } else {
                Write-Message @{
                    jsonrpc = '2.0'
                    id      = $id
                    error   = @{ code = -32601; message = "Unknown tool: $toolName" }
                }
            }
        }
        default {
            if ($id) {
                Write-Message @{
                    jsonrpc = '2.0'
                    id      = $id
                    error   = @{ code = -32601; message = "Method not found: $($msg.method)" }
                }
            }
        }
    }
}
