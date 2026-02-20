const express = require('express');
const WebSocket = require('ws');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('../client/build'));

// In-memory storage for MVP (will move to PostgreSQL later)
let agents = new Map(); // agentId -> agent info
let workflows = new Map(); // workflowId -> workflow definition
let workflowRuns = new Map(); // runId -> run status
let gateways = new Map(); // gatewayId -> WebSocket connection

// WebSocket server for real-time updates to frontend
const wss = new WebSocket.Server({ port: 3002 });
let frontendClients = new Set();

wss.on('connection', (ws) => {
  frontendClients.add(ws);
  
  // Send current state to new client
  ws.send(JSON.stringify({
    type: 'INITIAL_STATE',
    agents: Array.from(agents.values()),
    workflows: Array.from(workflows.values()),
    workflowRuns: Array.from(workflowRuns.values())
  }));

  ws.on('close', () => {
    frontendClients.delete(ws);
  });
});

// Broadcast to all frontend clients
function broadcast(data) {
  frontendClients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
}

// OpenClaw Gateway Connection Manager
class GatewayManager {
  constructor() {
    this.connections = new Map();
  }

  async connectGateway(gatewayUrl, apiKey) {
    const gatewayId = uuidv4();
    
    try {
      // Mock OpenClaw gateway connection for MVP
      // In real implementation, this would connect to ws://gateway:18789/ws
      const mockAgent = {
        id: uuidv4(),
        name: `Agent-${Math.random().toString(36).substr(2, 5)}`,
        status: 'idle',
        gatewayId,
        gatewayUrl,
        lastSeen: new Date(),
        tokenUsage: Math.floor(Math.random() * 1000),
        cost: (Math.random() * 10).toFixed(2)
      };
      
      agents.set(mockAgent.id, mockAgent);
      
      // Simulate agent status changes
      setInterval(() => {
        if (agents.has(mockAgent.id)) {
          const statuses = ['idle', 'working', 'thinking', 'waiting'];
          mockAgent.status = statuses[Math.floor(Math.random() * statuses.length)];
          mockAgent.lastSeen = new Date();
          mockAgent.tokenUsage += Math.floor(Math.random() * 50);
          mockAgent.cost = (parseFloat(mockAgent.cost) + Math.random() * 0.5).toFixed(2);
          
          broadcast({
            type: 'AGENT_UPDATE',
            agent: mockAgent
          });
        }
      }, 5000 + Math.random() * 5000);

      broadcast({
        type: 'AGENT_DISCOVERED',
        agent: mockAgent
      });

      return { gatewayId, connected: true };
    } catch (error) {
      console.error('Failed to connect to gateway:', error);
      throw error;
    }
  }
}

const gatewayManager = new GatewayManager();

// Workflow Execution Engine
class WorkflowEngine {
  async executeWorkflow(workflowId, inputs = {}) {
    const workflow = workflows.get(workflowId);
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    const runId = uuidv4();
    const workflowRun = {
      id: runId,
      workflowId,
      status: 'running',
      startTime: new Date(),
      steps: [],
      inputs,
      outputs: {}
    };

    workflowRuns.set(runId, workflowRun);
    broadcast({
      type: 'WORKFLOW_STARTED',
      run: workflowRun
    });

    try {
      // Execute workflow steps sequentially
      for (let i = 0; i < workflow.steps.length; i++) {
        const step = workflow.steps[i];
        const stepRun = await this.executeStep(step, workflowRun, i);
        workflowRun.steps.push(stepRun);
        
        broadcast({
          type: 'WORKFLOW_STEP_COMPLETED',
          run: workflowRun,
          step: stepRun
        });
      }

      workflowRun.status = 'completed';
      workflowRun.endTime = new Date();
    } catch (error) {
      workflowRun.status = 'failed';
      workflowRun.error = error.message;
      workflowRun.endTime = new Date();
    }

    broadcast({
      type: 'WORKFLOW_COMPLETED',
      run: workflowRun
    });

    return workflowRun;
  }

  async executeStep(step, workflowRun, stepIndex) {
    const stepRun = {
      id: uuidv4(),
      stepIndex,
      agentId: step.agentId,
      prompt: step.prompt,
      status: 'running',
      startTime: new Date()
    };

    // Simulate agent work
    const agent = agents.get(step.agentId);
    if (agent) {
      agent.status = 'working';
      broadcast({
        type: 'AGENT_UPDATE',
        agent
      });
    }

    // Mock execution time (1-5 seconds)
    await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 4000));

    // Mock response
    stepRun.output = `Mock response from ${agent?.name || 'Unknown Agent'} for: "${step.prompt.substring(0, 50)}..."`;
    stepRun.status = 'completed';
    stepRun.endTime = new Date();
    stepRun.tokenUsage = Math.floor(Math.random() * 200) + 50;

    if (agent) {
      agent.status = 'idle';
      agent.tokenUsage += stepRun.tokenUsage;
      agent.cost = (parseFloat(agent.cost) + stepRun.tokenUsage * 0.002).toFixed(2);
      
      broadcast({
        type: 'AGENT_UPDATE',
        agent
      });
    }

    return stepRun;
  }
}

const workflowEngine = new WorkflowEngine();

// REST API Routes
app.get('/api/agents', (req, res) => {
  res.json(Array.from(agents.values()));
});

app.get('/api/workflows', (req, res) => {
  res.json(Array.from(workflows.values()));
});

app.get('/api/workflow-runs', (req, res) => {
  res.json(Array.from(workflowRuns.values()));
});

app.post('/api/gateways/connect', async (req, res) => {
  try {
    const { gatewayUrl, apiKey } = req.body;
    const result = await gatewayManager.connectGateway(gatewayUrl, apiKey);
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.post('/api/workflows', (req, res) => {
  const workflow = {
    id: uuidv4(),
    name: req.body.name,
    description: req.body.description,
    steps: req.body.steps || [],
    created: new Date(),
    ...req.body
  };
  
  workflows.set(workflow.id, workflow);
  res.json(workflow);
});

app.post('/api/workflows/:id/execute', async (req, res) => {
  try {
    const workflowId = req.params.id;
    const inputs = req.body.inputs || {};
    const run = await workflowEngine.executeWorkflow(workflowId, inputs);
    res.json(run);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Load sample workflows
async function loadSampleData() {
  // Sample workflow templates
  const sampleWorkflows = [
    {
      id: 'template-research-pipeline',
      name: 'Research Pipeline',
      description: 'Web research → Analysis → Report generation',
      isTemplate: true,
      steps: [
        {
          id: uuidv4(),
          name: 'Web Research',
          agentId: null, // Will be selected by user
          prompt: 'Research recent developments in {{topic}}',
          outputKey: 'research_data'
        },
        {
          id: uuidv4(),
          name: 'Analysis',
          agentId: null,
          prompt: 'Analyze the research data: {{research_data}}',
          outputKey: 'analysis'
        },
        {
          id: uuidv4(),
          name: 'Report Generation',
          agentId: null,
          prompt: 'Create a report based on analysis: {{analysis}}',
          outputKey: 'final_report'
        }
      ],
      created: new Date()
    },
    {
      id: 'template-content-creation',
      name: 'Content Creation Pipeline',
      description: 'Topic research → Content outline → Content writing → SEO optimization',
      isTemplate: true,
      steps: [
        {
          id: uuidv4(),
          name: 'Topic Research',
          agentId: null,
          prompt: 'Research trending topics in {{industry}}',
          outputKey: 'topics'
        },
        {
          id: uuidv4(),
          name: 'Content Outline',
          agentId: null,
          prompt: 'Create content outline for: {{topics}}',
          outputKey: 'outline'
        },
        {
          id: uuidv4(),
          name: 'Content Writing',
          agentId: null,
          prompt: 'Write content based on outline: {{outline}}',
          outputKey: 'content'
        },
        {
          id: uuidv4(),
          name: 'SEO Optimization',
          agentId: null,
          prompt: 'Optimize content for SEO: {{content}}',
          outputKey: 'optimized_content'
        }
      ],
      created: new Date()
    }
  ];

  sampleWorkflows.forEach(workflow => {
    workflows.set(workflow.id, workflow);
  });
}

// Initialize server
async function startServer() {
  await loadSampleData();
  
  app.listen(PORT, () => {
    console.log(`🦞 ClawFlow server running on port ${PORT}`);
    console.log(`🔌 WebSocket server running on port 3002`);
    console.log(`📊 Dashboard: http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);