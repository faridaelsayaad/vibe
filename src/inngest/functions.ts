import { openai, gemini, createAgent, createTool, createNetwork, type Tool, type Message, createState } from "@inngest/agent-kit";
import OpenAI from "openai";

import { Sandbox } from "@e2b/code-interpreter";


import { inngest } from "./client";
import { getSandbox, lastAssistantTextMessageContent, parseAgentOutput } from "./utils";

import {z} from "zod";
import { FRAGMENT_TITLE_PROMPT, PROMPT, RESPONSE_PROMPT } from "@/prompts";

import { prisma } from "@/lib/db";
import { SANDBOX_TIMEOUT } from "./types";

interface AgentState {
  summary: string;
  files: { [path: string]: string };
};

export const codeAgentFunction = inngest.createFunction(
  { id: "code-agent" },
  { event: "code-agent/run" },
  async ({ event, step }) => {

    const sandboxID = await step.run("get sandbox ID", async () => {
      const sandbox = await Sandbox.create("code-interpreter-v1");
      await sandbox.setTimeout(SANDBOX_TIMEOUT);
      return sandbox.sandboxId;
    });

    const previousMessages = await step.run("get-previous-messages", async () => {
      const formattedMessages: Message[] = [];

      const messages = await prisma.message.findMany({
        where: {
          projectId: event.data.projectId,
        },
        orderBy: {
          createdAt: "desc",
        },
        take: 5,
      });

      for (const message of messages) {
        formattedMessages.push({
          type: "text",
          role: message.role === "ASSISTANT" ? "assistant" : "user",
          content: message.content,
        })
      }

      return formattedMessages.reverse();
    });

    const state = createState<AgentState>(
      {
        summary: "",
        files: {},
      },
      {
        messages: previousMessages,
      },
    );

    // Create a new agent with a system prompt (you can add optional tools, too)
    const codeAgent = createAgent<AgentState>({
      name: "code-agent",
      description: "An expert coding agent",
      system: PROMPT,
      model: openai({
        model: process.env.OPENCODE_MODEL ?? "gpt-4o-mini",
        apiKey: process.env.OPENCODE_API_KEY,
        baseUrl: process.env.OPENCODE_BASE_URL,
      }),
      tools: [
        createTool({
          name: "terminal",
          description: "Use the terminal to run commands",
          parameters: z.object({
            command: z.string(),
          }),
          handler: async ({ command }, { step }) => {
            return await step?.run("terminal", async () => {
              const buffers = { stdout: "", stderr: "" };

              try {
                const sandbox = await getSandbox(sandboxID);
                const result = await sandbox.commands.run(command, {
                  onStdout: (data: string) => {
                    buffers.stdout += data;
                  },
                  onStderr: (data: string) => {
                    buffers.stderr += data;
                  },
                });
                return result.stdout;
              } catch (e) {
                console.error(
                  `Command failed: ${e} \nstdout: ${buffers.stdout}\nstderr: ${buffers.stderr}`,
                );
                return `Command failed: ${e} \nstdout: ${buffers.stdout}\nstderr: ${buffers.stderr}`;
              }
            });
          },
        }),
        createTool({
          name: "createOrUpdateFiles",
          description: "Create or update files in the sandbox",
          parameters: z.object({
            files: z.array(
              z.object({
                path: z.string(),
                content: z.string(),
              }),
            ),
          }),
          handler: async(
            { files },
            { step, network }: Tool.Options<AgentState>
          ) => {
            const newFiles = await step?.run("createOrUpdateFiles", async () => {
              try {
                const updatedFiles = network.state.data.files || {};
                const sandbox = await getSandbox(sandboxID);
                for (const file of files) {
                  await sandbox.files.write(file.path, file.content);
                  updatedFiles[file.path] = file.content;
                }
                return updatedFiles;
              } catch (e) {
                return "Error" + e;
              }
            });

            if (typeof newFiles === "object") {
              network.state.data.files = newFiles;
            }
          }
        }),
        createTool({
          name: "readFiles",
          description: "Read files from the sandbox",
          parameters: z.object({
            files: z.array(z.string()),
          }),
          handler: async ({files}, {step}) => {
            return await step?.run("readFiles", async () => {
              try {
                const sandbox = await getSandbox(sandboxID);
                const contents = [];
                for (const file of files) {
                  const content = await sandbox.files.read(file);
                  contents.push({ path: file, content});
                }
                return JSON.stringify(contents);
              } catch (e) {
                return "Error: " + e;
              }
            })
          }
        })
      ],
      lifecycle: {
        onResponse: async ({ result, network }) => {
          const lastAssistantMessageText =lastAssistantTextMessageContent(result);
        
          if (lastAssistantMessageText && network) {
            if (lastAssistantMessageText.includes("<task_summary>")) {
              network.state.data.summary = lastAssistantMessageText
            }
          }

          return result;
        },
      }
    });

    const network = createNetwork<AgentState>({
      name: "coding-agent-network",
      agents: [codeAgent],
      maxIter: 8, // Reduced iterations for faster generation
      defaultState: state,
      router: async ({ network }) => {
        const summary = network.state.data.summary;

        if (summary) {
          return;
        }

        return codeAgent;
      }

    })

    const result = await network.run(event.data.value, { state });

    // Automatically setup and start the Next.js dev server with better reliability
    await step.run("auto-setup-dev-server", async () => {
      try {
        const sandbox = await getSandbox(sandboxID);
        
        // Kill any existing processes on port 3000
        await sandbox.commands.run("pkill -f 'next dev' || true");
        await sandbox.commands.run("lsof -ti:3000 | xargs kill -9 || true");
        
        // Wait a moment for cleanup
        await new Promise(resolve => setTimeout(resolve, 2000));
        
        // Check if we have a project directory
        const hasProject = await sandbox.commands.run("test -f package.json && echo 'found' || echo 'missing'");
        
        if (hasProject.stdout.includes('found')) {
          console.log("📦 Found package.json, setting up dev server...");
          
          // Install dependencies with better error handling
          await sandbox.commands.run("npm ci --prefer-offline --no-audit --no-fund 2>/tmp/npm.log || npm install --no-audit --no-fund 2>/tmp/npm.log");
          
          // Start dev server bound to all interfaces with proper logging
          await sandbox.commands.run("npm run dev -- --hostname 0.0.0.0 --port 3000 > /tmp/next.log 2>&1 & echo $! > /tmp/next.pid");
          
          // Wait for server to start (reduced from 30 to 15 attempts)
          for (let i = 0; i < 15; i++) {
            try {
              const response = await sandbox.commands.run("curl -s -o /dev/null -w '%{http_code}' http://localhost:3000 || echo '000'");
              if (response.stdout.includes('200') || response.stdout.includes('404')) {
                console.log(`✅ Dev server ready after ${(i + 1) * 2}s`);
                break;
              }
              console.log(`⏳ Waiting for dev server... attempt ${i + 1}/30`);
              await new Promise(resolve => setTimeout(resolve, 2000));
            } catch (e) {
              console.log(`🔄 Server not ready yet, attempt ${i + 1}/30`);
              await new Promise(resolve => setTimeout(resolve, 2000));
            }
          }
        } else {
          console.log("❌ No package.json found - agent should create project first");
        }
      } catch (error) {
        console.error("❌ Auto-setup failed:", error);
        // Don't throw - let the readiness check below handle it
      }
    });

    // Enhanced readiness verification with auto-fix
    await step.run("verify-dev-server-ready", async () => {
      try {
        const sandbox = await getSandbox(sandboxID);
        let isReady = false;
        
        // Enhanced readiness check with multiple strategies (reduced from 20 to 12 attempts)
        for (let attempt = 1; attempt <= 12; attempt++) {
          try {
            // Strategy 1: Check if process is running
            const processCheck = await sandbox.commands.run("pgrep -f 'next dev' > /dev/null && echo 'running' || echo 'stopped'");
            
            // Strategy 2: Check port availability
            const portCheck = await sandbox.commands.run("lsof -i:3000 > /dev/null && echo 'open' || echo 'closed'");
            
            // Strategy 3: HTTP request test
            const httpCheck = await sandbox.commands.run("curl -s -f -m 5 http://localhost:3000 > /dev/null && echo 'ok' || echo 'fail'");
            
            console.log(`🔍 Attempt ${attempt}/20: Process=${processCheck.stdout.trim()}, Port=${portCheck.stdout.trim()}, HTTP=${httpCheck.stdout.trim()}`);
            
            if (httpCheck.stdout.includes('ok') || 
               (processCheck.stdout.includes('running') && portCheck.stdout.includes('open'))) {
              console.log("✅ Dev server is fully ready!");
              isReady = true;
              break;
            }
            
            // If process died, try to restart it
            if (processCheck.stdout.includes('stopped') && attempt < 15) {
              console.log("🔄 Restarting dev server...");
              await sandbox.commands.run("cd $(find . -name package.json -type f | head -1 | xargs dirname) 2>/dev/null || cd . && npm run dev -- --hostname 0.0.0.0 --port 3000 > /tmp/next.log 2>&1 & echo $! > /tmp/next.pid");
            }
            
            await new Promise((resolve) => setTimeout(resolve, 3000));
          } catch (error) {
            console.log(`❌ Check failed on attempt ${attempt}: ${error}`);
            await new Promise((resolve) => setTimeout(resolve, 3000));
          }
        }
        
        if (!isReady) {
          console.log("⚠️ Dev server readiness timeout - checking logs...");
          try {
            const logs = await sandbox.commands.run("tail -20 /tmp/next.log 2>/dev/null || echo 'No logs found'");
            console.log("📋 Next.js logs:", logs.stdout);
          } catch (_) {}
        }
        
        return isReady;
      } catch (error) {
        console.error("❌ Failed to verify dev server readiness:", error);
        return false;
      }
    });

    const fragmentTitleGenerator = createAgent({
      name: "fragment-title-generator",
      description: "A fragment title generator",
      system: FRAGMENT_TITLE_PROMPT,
      model: openai({
        model: process.env.OPENCODE_MODEL ?? "gpt-4o-mini",
        apiKey: process.env.OPENCODE_API_KEY,
        baseUrl: process.env.OPENCODE_BASE_URL,
      }),
    });

    const responseGenerator = createAgent({
      name: "response-generator",
      description: "A response generator",
      system: RESPONSE_PROMPT,
      model: openai({
        model: process.env.OPENCODE_MODEL ?? "gpt-4o-mini",
        apiKey: process.env.OPENCODE_API_KEY,
        baseUrl: process.env.OPENCODE_BASE_URL,
      }),
    });

    const { output: fragmentTitleOutput } = await fragmentTitleGenerator.run(result.state.data.summary);
    const { output: responseOutput } = await responseGenerator.run(result.state.data.summary);


    const isError = 
      !result.state.data.summary || 
      Object.keys(result.state.data.files || {}).length === 0;

    const sandboxUrl = await step.run("get sandbox URL", async () => {
      const sandbox = await getSandbox(sandboxID);
      const host = sandbox.getHost(3000);
      return `https://${host}`;
    });

    await step.run("save-result", async () => {
      if (isError) {
        return await prisma.message.create({
          data: {
            projectId: event.data.projectId,
            content: "An error occurred while running the code agent. Please try again.",
            role: "ASSISTANT",
            type: "ERROR",
          },
        });
      }
      return await prisma.message.create({
        data: {
          projectId: event.data.projectId,
          content: parseAgentOutput(responseOutput),
          role: "ASSISTANT",
          type: "RESULT",
          fragment: {
            create: {
              sandboxUrl: sandboxUrl,
              title: parseAgentOutput(fragmentTitleOutput),
              files: result.state.data.files,
            },
          },
        },
      })
    });
    
    return { 
      url: sandboxUrl,
      title: "Fragmment",
      files: result.state.data.files,
      summary: result.state.data.summary,
    };
  },
);