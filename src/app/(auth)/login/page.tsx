'use client'

import { useActionState } from 'react'
import { login } from '@/actions/auth'
import type { LoginState } from '@/actions/auth'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const initialState: LoginState = null

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, initialState)

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-sm">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold">제안 관리 시스템</CardTitle>
            <p className="text-sm text-muted-foreground mt-1">로그인</p>
          </CardHeader>
          <CardContent>
            <form action={action} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="employeeNo">사번</Label>
                <Input
                  id="employeeNo"
                  name="employeeNo"
                  type="text"
                  placeholder="사번을 입력하세요"
                  required
                  autoComplete="username"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">비밀번호</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="비밀번호를 입력하세요"
                  required
                  autoComplete="current-password"
                />
              </div>

              {state?.error && (
                <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
                  {state.error}
                </div>
              )}

              <Button type="submit" className="w-full" disabled={pending}>
                {pending ? '로그인 중...' : '로그인'}
              </Button>
            </form>

            <div className="mt-6 rounded-md bg-gray-50 p-3">
              <p className="text-xs font-medium text-gray-500 mb-2">데모 계정 (비밀번호: pass1234)</p>
              <ul className="text-xs text-gray-400 space-y-1">
                <li>• <span className="font-mono">admin</span> — 관리자</li>
                <li>• <span className="font-mono">reviewer</span> — 심사자</li>
                <li>• <span className="font-mono">proposer</span> — 제안자</li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
