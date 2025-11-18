"use client"

import type React from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Calendar } from "lucide-react"

interface RightPanelProps {
  role: "admin" | "operator" | "customer"
  stats?: {
    label: string
    value: string | number
    trend?: string
    icon?: React.ReactNode
  }[]
  recentActivity?: {
    title: string
    description: string
    time: string
    type?: "info" | "success" | "warning" | "error"
  }[]
}

export function RightPanel({ role, stats, recentActivity }: RightPanelProps) {
  return (
    <div className="space-y-4">
      {/* Quick Stats */}
      {stats && stats.length > 0 && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Quick Stats</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {stats.map((stat, index) => (
              <div key={index} className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {stat.icon}
                  <span className="text-sm text-muted-foreground">{stat.label}</span>
                </div>
                <div className="text-right">
                  <div className="font-semibold">{stat.value}</div>
                  {stat.trend && <div className="text-xs text-muted-foreground">{stat.trend}</div>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Recent Activity */}
      {recentActivity && recentActivity.length > 0 && (
        <Card className="border-border bg-card">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Recent Activity</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentActivity.map((activity, index) => (
              <div key={index} className="space-y-1">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-medium leading-tight">{activity.title}</p>
                  {activity.type && (
                    <Badge
                      variant={
                        activity.type === "success"
                          ? "default"
                          : activity.type === "error"
                            ? "destructive"
                            : "secondary"
                      }
                      className="shrink-0"
                    >
                      {activity.type}
                    </Badge>
                  )}
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{activity.description}</p>
                <p className="text-xs text-muted-foreground">{activity.time}</p>
                {index < recentActivity.length - 1 && <div className="mt-3 border-t border-border" />}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Calendar Widget */}
      <Card className="border-border bg-card">
        <CardHeader>
          <CardTitle className="text-sm font-medium">Calendar</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-4">
            <Calendar className="h-8 w-8 text-muted-foreground" />
          </div>
          <p className="text-center text-xs text-muted-foreground">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
