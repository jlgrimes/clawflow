import { useState, useEffect } from 'react';
import { Activity, Play, Plus, Zap, DollarSign, Clock } from 'lucide-react';

export default function Dashboard() {
  const [agents, setAgents] = useState([]);
  const [workflows, setWorkflows] = useState([]);
  const [workflowRuns, setWorkflowRuns] = useState([]);
  const [connected, setConnected] = useState(false);
  const [ws, setWs] = useState(null);

  useEffect(() => {
    // Connect to WebSocket for real-time updates
    const websocket = new WebSocket('ws://localhost:3002');
    setWs(websocket);

    websocket.onopen = () => {
      setConnected(true);
      console.log('🔌 Connected to ClawFlow backend');
    };

    websocket.onmessage = (event) => {
      const data = JSON.parse(event.data);
      console.log('📡 Received:', data);

      switch (data.type) {
        case 'INITIAL_STATE':
          setAgents(data.agents);
          setWorkflows(data.workflows);
          setWorkflowRuns(data.workflowRuns);
          break;
        case 'AGENT_DISCOVERED':
        case 'AGENT_UPDATE':
          setAgents(prev => {
            const updated = [...prev];
            const index = updated.findIndex(a => a.id === data.agent.id);
            if (index >= 0) {
              updated[index] = data.agent;
            } else {
              updated.push(data.agent);
            }
            return updated;
          });
          break;
        case 'WORKFLOW_STARTED':
        case 'WORKFLOW_COMPLETED':
        case 'WORKFLOW_STEP_COMPLETED':
          setWorkflowRuns(prev => {
            const updated = [...prev];
            const index = updated.findIndex(r => r.id === data.run.id);
            if (index >= 0) {
              updated[index] = data.run;
            } else {
              updated.push(data.run);
            }
            return updated;
          });
          break;
      }
    };

    websocket.onclose = () => {
      setConnected(false);
      console.log('🔌 Disconnected from ClawFlow backend');
    };

    return () => {
      websocket.close();
    };
  }, []);

  const connectGateway = async () => {
    try {
      const response = await fetch('/api/gateways/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gatewayUrl: 'localhost:18789',
          apiKey: 'demo-key'
        })
      });
      const result = await response.json();
      console.log('Gateway connected:', result);
    } catch (error) {
      console.error('Failed to connect gateway:', error);
    }
  };

  const executeWorkflow = async (workflowId) => {
    try {
      const response = await fetch(`/api/workflows/${workflowId}/execute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          inputs: { topic: 'AI agent orchestration', industry: 'Technology' }
        })
      });
      const result = await response.json();
      console.log('Workflow started:', result);
    } catch (error) {
      console.error('Failed to execute workflow:', error);
    }
  };

  const totalCost = agents.reduce((sum, agent) => sum + parseFloat(agent.cost || 0), 0);
  const totalTokens = agents.reduce((sum, agent) => sum + (agent.tokenUsage || 0), 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center">
              <div className="text-2xl font-bold text-claw-orange">🦞</div>
              <h1 className="ml-2 text-2xl font-bold text-gray-900">ClawFlow</h1>
              <span className="ml-3 px-2 py-1 text-xs rounded-full bg-green-100 text-green-800">
                {connected ? '🟢 Connected' : '🔴 Disconnected'}
              </span>
            </div>
            <div className="flex space-x-4">
              <button
                onClick={connectGateway}
                className="bg-claw-blue text-white px-4 py-2 rounded-md hover:bg-blue-600 flex items-center"
              >
                <Plus className="w-4 h-4 mr-2" />
                Connect Gateway
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <Activity className="h-8 w-8 text-claw-blue" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Active Agents</p>
                <p className="text-2xl font-bold text-gray-900">{agents.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <Zap className="h-8 w-8 text-yellow-500" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Tokens</p>
                <p className="text-2xl font-bold text-gray-900">{totalTokens.toLocaleString()}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <DollarSign className="h-8 w-8 text-green-500" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Cost</p>
                <p className="text-2xl font-bold text-gray-900">${totalCost.toFixed(2)}</p>
              </div>
            </div>
          </div>
          <div className="bg-white rounded-lg shadow p-6">
            <div className="flex items-center">
              <Clock className="h-8 w-8 text-purple-500" />
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Workflow Runs</p>
                <p className="text-2xl font-bold text-gray-900">{workflowRuns.length}</p>
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Agents */}
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Active Agents</h2>
            </div>
            <div className="p-6">
              {agents.length === 0 ? (
                <p className="text-gray-500 text-center py-8">
                  No agents connected. Click "Connect Gateway" to discover agents.
                </p>
              ) : (
                <div className="space-y-4">
                  {agents.map(agent => (
                    <div key={agent.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                      <div>
                        <h3 className="font-medium text-gray-900">{agent.name}</h3>
                        <p className={`text-sm capitalize agent-status-${agent.status}`}>
                          {agent.status}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">{agent.tokenUsage} tokens</p>
                        <p className="text-sm font-medium">${agent.cost}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Workflows */}
          <div className="bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Workflow Templates</h2>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {workflows.filter(w => w.isTemplate).map(workflow => (
                  <div key={workflow.id} className="flex items-center justify-between p-4 border border-gray-200 rounded-lg">
                    <div>
                      <h3 className="font-medium text-gray-900">{workflow.name}</h3>
                      <p className="text-sm text-gray-600">{workflow.description}</p>
                      <p className="text-xs text-gray-400 mt-1">
                        {workflow.steps.length} steps
                      </p>
                    </div>
                    <button
                      onClick={() => executeWorkflow(workflow.id)}
                      disabled={agents.length === 0}
                      className="bg-claw-orange text-white px-3 py-1 rounded text-sm hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
                    >
                      <Play className="w-3 h-3 mr-1" />
                      Run
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Workflow Runs */}
        {workflowRuns.length > 0 && (
          <div className="mt-8 bg-white rounded-lg shadow">
            <div className="px-6 py-4 border-b border-gray-200">
              <h2 className="text-lg font-medium text-gray-900">Recent Workflow Runs</h2>
            </div>
            <div className="p-6">
              <div className="space-y-4">
                {workflowRuns.slice(-5).reverse().map(run => (
                  <div key={run.id} className="p-4 border border-gray-200 rounded-lg">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-medium text-gray-900">
                          {workflows.find(w => w.id === run.workflowId)?.name || 'Unknown Workflow'}
                        </h3>
                        <p className={`text-sm capitalize workflow-status-${run.status}`}>
                          {run.status}
                        </p>
                      </div>
                      <span className="text-xs text-gray-500">
                        {new Date(run.startTime).toLocaleTimeString()}
                      </span>
                    </div>
                    {run.steps.length > 0 && (
                      <div className="mt-3">
                        <div className="text-xs text-gray-600 mb-1">
                          Progress: {run.steps.length} / {workflows.find(w => w.id === run.workflowId)?.steps.length || 0} steps
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-claw-blue h-2 rounded-full" 
                            style={{ 
                              width: `${(run.steps.length / (workflows.find(w => w.id === run.workflowId)?.steps.length || 1)) * 100}%` 
                            }}
                          ></div>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}