'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { commissionRulesApi, usersApi, apiKeysApi } from '@/lib/api-client';
import { formatCurrency, formatDate } from '@/lib/utils';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Plus, Trash2, Copy, Eye, EyeOff } from 'lucide-react';
import { toast } from 'sonner';

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<'commission' | 'users' | 'apikeys'>('commission');
  const [showRuleDialog, setShowRuleDialog] = useState(false);
  const [showUserDialog, setShowUserDialog] = useState(false);
  const [showApiKeyDialog, setShowApiKeyDialog] = useState(false);
  const [newRule, setNewRule] = useState({
    type: 'percentage',
    value: '',
    minAmount: '',
    maxAmount: '',
  });
  const [newUser, setNewUser] = useState({
    email: '',
    name: '',
    role: 'viewer',
  });
  const [newApiKey, setNewApiKey] = useState({
    name: '',
    description: '',
    permissions: [] as string[],
  });
  const queryClient = useQueryClient();

  const { data: rulesData } = useQuery({
    queryKey: ['commission-rules'],
    queryFn: commissionRulesApi.getRules,
  });

  const { data: usersData } = useQuery({
    queryKey: ['users'],
    queryFn: usersApi.getUsers,
  });

  const { data: apiKeysData } = useQuery({
    queryKey: ['api-keys'],
    queryFn: () => apiKeysApi.getApiKeys({ perPage: 100 }),
  });

  const createRuleMutation = useMutation({
    mutationFn: (data: any) => commissionRulesApi.createRule(data),
    onSuccess: () => {
      toast.success('Commission rule created');
      queryClient.invalidateQueries({ queryKey: ['commission-rules'] });
      setShowRuleDialog(false);
      setNewRule({ type: 'percentage', value: '', minAmount: '', maxAmount: '' });
    },
    onError: () => toast.error('Failed to create rule'),
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (id: string) => commissionRulesApi.deleteRule(id),
    onSuccess: () => {
      toast.success('Rule deleted');
      queryClient.invalidateQueries({ queryKey: ['commission-rules'] });
    },
    onError: () => toast.error('Failed to delete rule'),
  });

  const createUserMutation = useMutation({
    mutationFn: (data: any) => usersApi.createUser(data),
    onSuccess: () => {
      toast.success('User created');
      queryClient.invalidateQueries({ queryKey: ['users'] });
      setShowUserDialog(false);
      setNewUser({ email: '', name: '', role: 'viewer' });
    },
    onError: () => toast.error('Failed to create user'),
  });

  const createApiKeyMutation = useMutation({
    mutationFn: (data: any) => apiKeysApi.createApiKey(data),
    onSuccess: () => {
      toast.success('API key created');
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
      setShowApiKeyDialog(false);
      setNewApiKey({ name: '', description: '', permissions: [] });
    },
    onError: () => toast.error('Failed to create API key'),
  });

  const revokeApiKeyMutation = useMutation({
    mutationFn: (id: string) => apiKeysApi.revokeApiKey(id),
    onSuccess: () => {
      toast.success('API key revoked');
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
    onError: () => toast.error('Failed to revoke API key'),
  });

  const deleteApiKeyMutation = useMutation({
    mutationFn: (id: string) => apiKeysApi.deleteApiKey(id),
    onSuccess: () => {
      toast.success('API key deleted');
      queryClient.invalidateQueries({ queryKey: ['api-keys'] });
    },
    onError: () => toast.error('Failed to delete API key'),
  });

  const rules = rulesData || [];
  const users = usersData || [];
  const apiKeys = apiKeysData?.data || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground">Manage commission rules and users</p>
      </div>

      {/* Tabs */}
      <div className="border-b">
        <div className="flex space-x-4">
          <button
            onClick={() => setActiveTab('commission')}
            className={`pb-2 text-sm font-medium ${
              activeTab === 'commission'
                ? 'border-b-2 border-primary'
                : 'text-muted-foreground'
            }`}
          >
            Commission Rules
          </button>
          <button
            onClick={() => setActiveTab('users')}
            className={`pb-2 text-sm font-medium ${
              activeTab === 'users' ? 'border-b-2 border-primary' : 'text-muted-foreground'
            }`}
          >
            Users
          </button>
          <button
            onClick={() => setActiveTab('apikeys')}
            className={`pb-2 text-sm font-medium ${
              activeTab === 'apikeys' ? 'border-b-2 border-primary' : 'text-muted-foreground'
            }`}
          >
            API Keys
          </button>
        </div>
      </div>

      {/* Commission Rules Tab */}
      {activeTab === 'commission' && (
        <div className="space-y-4">
          <div className="flex justify-between">
            <p className="text-sm text-muted-foreground">{rules.length} rules</p>
            <Button onClick={() => setShowRuleDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add Rule
            </Button>
          </div>

          <div className="space-y-4">
            {rules.map((rule: any) => (
              <Card key={rule.id}>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg capitalize">{rule.type} Rule</CardTitle>
                      <CardDescription>
                        {rule.type === 'percentage'
                          ? `${rule.value}%`
                          : `${formatCurrency(rule.valuePaise)}`}
                      </CardDescription>
                    </div>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => deleteRuleMutation.mutate(rule.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="text-sm text-muted-foreground">
                    {rule.minAmountPaise && `Min: ${formatCurrency(rule.minAmountPaise)}`}
                    {rule.minAmountPaise && rule.maxAmountPaise && ' | '}
                    {rule.maxAmountPaise && `Max: ${formatCurrency(rule.maxAmountPaise)}`}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Users Tab */}
      {activeTab === 'users' && (
        <div className="space-y-4">
          <div className="flex justify-between">
            <p className="text-sm text-muted-foreground">{users.length} users</p>
            <Button onClick={() => setShowUserDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Add User
            </Button>
          </div>

          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b bg-muted">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Email</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Role</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {users.map((user: any) => (
                    <tr key={user.id} className="hover:bg-muted/50">
                      <td className="px-4 py-3">{user.name}</td>
                      <td className="px-4 py-3">{user.email}</td>
                      <td className="px-4 py-3 capitalize">{user.role}</td>
                      <td className="px-4 py-3 text-sm">{formatDate(user.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* API Keys Tab */}
      {activeTab === 'apikeys' && (
        <div className="space-y-4">
          <div className="flex justify-between">
            <p className="text-sm text-muted-foreground">{apiKeys.length} API keys</p>
            <Button onClick={() => setShowApiKeyDialog(true)}>
              <Plus className="mr-2 h-4 w-4" />
              Create API Key
            </Button>
          </div>

          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b bg-muted">
                  <tr>
                    <th className="px-4 py-3 text-left text-sm font-medium">Name</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Key Prefix</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Status</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Last Used</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Expires</th>
                    <th className="px-4 py-3 text-left text-sm font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {apiKeys.map((apiKey: any) => (
                    <tr key={apiKey.id} className="hover:bg-muted/50">
                      <td className="px-4 py-3">
                        <div className="font-medium">{apiKey.name}</div>
                        <div className="text-sm text-muted-foreground">{apiKey.description}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-sm">{apiKey.keyPrefix}_********</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-full px-2 py-1 text-xs font-semibold bg-gray-100 text-gray-800">
                          {apiKey.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {apiKey.lastUsedAt ? formatDate(apiKey.lastUsedAt) : 'Never'}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {apiKey.expiresAt ? formatDate(apiKey.expiresAt) : 'Never'}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex space-x-2">
                          {apiKey.status === 'active' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => revokeApiKeyMutation.mutate(apiKey.id)}
                              disabled={revokeApiKeyMutation.isPending}
                            >
                              Revoke
                            </Button>
                          )}
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => deleteApiKeyMutation.mutate(apiKey.id)}
                            disabled={deleteApiKeyMutation.isPending}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* Create Rule Dialog */}
      <Dialog open={showRuleDialog} onOpenChange={setShowRuleDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Commission Rule</DialogTitle>
            <DialogDescription>Add a new commission rule</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Type</label>
              <select
                value={newRule.type}
                onChange={(e) => setNewRule({ ...newRule, type: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2"
              >
                <option value="percentage">Percentage</option>
                <option value="flat">Flat Fee</option>
              </select>
            </div>
            <div>
              <label className="text-sm font-medium">
                {newRule.type === 'percentage' ? 'Percentage (%)' : 'Amount (₹)'}
              </label>
              <Input
                type="number"
                step="0.01"
                value={newRule.value}
                onChange={(e) => setNewRule({ ...newRule, value: e.target.value })}
                placeholder="2.5"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Min Amount (₹) - Optional</label>
              <Input
                type="number"
                step="0.01"
                value={newRule.minAmount}
                onChange={(e) => setNewRule({ ...newRule, minAmount: e.target.value })}
                placeholder="0"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Max Amount (₹) - Optional</label>
              <Input
                type="number"
                step="0.01"
                value={newRule.maxAmount}
                onChange={(e) => setNewRule({ ...newRule, maxAmount: e.target.value })}
                placeholder="10000"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowRuleDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                const data: any = {
                  type: newRule.type,
                };
                if (newRule.type === 'percentage') {
                  data.value = parseFloat(newRule.value);
                } else {
                  data.valuePaise = Math.round(parseFloat(newRule.value) * 100);
                }
                if (newRule.minAmount) {
                  data.minAmountPaise = Math.round(parseFloat(newRule.minAmount) * 100);
                }
                if (newRule.maxAmount) {
                  data.maxAmountPaise = Math.round(parseFloat(newRule.maxAmount) * 100);
                }
                createRuleMutation.mutate(data);
              }}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create User Dialog */}
      <Dialog open={showUserDialog} onOpenChange={setShowUserDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create User</DialogTitle>
            <DialogDescription>Add a new admin user</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input
                value={newUser.name}
                onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                placeholder="John Doe"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Email</label>
              <Input
                type="email"
                value={newUser.email}
                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                placeholder="john@example.com"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
                className="w-full rounded-md border border-input bg-background px-3 py-2"
              >
                <option value="viewer">Viewer</option>
                <option value="editor">Editor</option>
                <option value="admin">Admin</option>
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowUserDialog(false)}>
              Cancel
            </Button>
            <Button onClick={() => createUserMutation.mutate(newUser)}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Create API Key Dialog */}
      <Dialog open={showApiKeyDialog} onOpenChange={setShowApiKeyDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create API Key</DialogTitle>
            <DialogDescription>Create a new API key for external integrations</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name</label>
              <Input
                value={newApiKey.name}
                onChange={(e) => setNewApiKey({ ...newApiKey, name: e.target.value })}
                placeholder="My API Key"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Input
                value={newApiKey.description}
                onChange={(e) => setNewApiKey({ ...newApiKey, description: e.target.value })}
                placeholder="For accessing payment data"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowApiKeyDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={() => createApiKeyMutation.mutate(newApiKey)}
              disabled={createApiKeyMutation.isPending}
            >
              {createApiKeyMutation.isPending ? 'Creating...' : 'Create'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
