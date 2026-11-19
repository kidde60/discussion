import { useEffect } from 'react'
import { Form, Input, Modal, Select } from 'antd'
import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useFieldArray, useForm } from 'react-hook-form'
import { z } from 'zod'
import type { Enrollment } from '../../types/participants'

const PHONE = /^\+?[0-9 ()-]{5,30}$/

const enrollmentSchema = z.object({
  classId: z.string().min(1, 'Choose a class'),
  attendanceMode: z.enum(['ONLINE', 'PHYSICAL']),
})

const schema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name').max(120),
  phoneNumber: z.string().trim().regex(PHONE, 'Enter a valid phone number'),
  registrationNumber: z.string().trim().min(1, 'Enter the registration number').max(60),
  enrollments: z.array(enrollmentSchema).min(1, 'Choose at least one class'),
})

export type ParticipantFormValues = z.infer<typeof schema>

type Props = {
  open: boolean
  editing: Enrollment | null
  classOptions: { value: string; label: string }[]
  defaultClassId: string | null
  submitting: boolean
  onCancel: () => void
  onSubmit: (values: ParticipantFormValues) => void
}

export default function ParticipantFormModal({ open, editing, classOptions, defaultClassId, submitting, onCancel, onSubmit }: Props) {
  const { control, handleSubmit, reset, getValues } = useForm<ParticipantFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { fullName: '', phoneNumber: '', registrationNumber: '', enrollments: [] },
  })
  const { fields, replace } = useFieldArray({ control, name: 'enrollments' })

  useEffect(() => {
    if (!open) return
    reset(
      editing
        ? { fullName: editing.fullName, phoneNumber: editing.phoneNumber ?? '', registrationNumber: editing.registrationNumber, enrollments: [{ classId: editing.classId, attendanceMode: editing.attendanceMode }] }
        : {
            fullName: '',
            phoneNumber: '',
            registrationNumber: '',
            enrollments: defaultClassId ? [{ classId: defaultClassId, attendanceMode: 'ONLINE' }] : [],
          },
    )
  }, [open, editing, defaultClassId, reset])

  const attendanceOptions: { value: 'ONLINE' | 'PHYSICAL'; label: string }[] = [
    { value: 'ONLINE', label: 'Online' },
    { value: 'PHYSICAL', label: 'Physical' },
  ]

  return (
    <Modal
      title={editing ? 'Edit participant' : 'Add participant'}
      open={open}
      onCancel={onCancel}
      onOk={handleSubmit(onSubmit)}
      okText={editing ? 'Save changes' : 'Add participant'}
      confirmLoading={submitting}
      destroyOnHidden
    >
      <Form layout="vertical" requiredMark={false} className="pt-2">
        {editing ? (
          <Form.Item label="Class">
            <Select disabled value={editing.classId} options={classOptions} />
          </Form.Item>
        ) : (
          <Controller
            name="enrollments"
            control={control}
            render={({ field, fieldState }) => (
              <Form.Item label="Classes" validateStatus={fieldState.error ? 'error' : ''} help={fieldState.error?.message}>
                <Select
                  mode="multiple"
                  placeholder="Choose one or more classes"
                  value={field.value?.map((e) => e.classId) ?? []}
                  onChange={(classIds: string[]) => {
                    const current = getValues('enrollments')
                    replace(classIds.map((classId) => current.find((e) => e.classId === classId) ?? { classId, attendanceMode: 'ONLINE' as const }))
                  }}
                  options={classOptions}
                />
              </Form.Item>
            )}
          />
        )}
        {editing ? (
          <Controller
            name="enrollments.0.attendanceMode"
            control={control}
            render={({ field, fieldState }) => (
              <Form.Item label="Attendance type" extra="Applies to this class only. A participant in a group can only change to the group's type after leaving it." validateStatus={fieldState.error ? 'error' : ''} help={fieldState.error?.message}>
                <Select {...field} options={attendanceOptions} />
              </Form.Item>
            )}
          />
        ) : (
          fields.map((field, index) => {
            const classOption = classOptions.find((o) => o.value === field.classId)
            return (
              <Controller
                key={field.id}
                name={`enrollments.${index}.attendanceMode`}
                control={control}
                render={({ field: attendanceField, fieldState }) => (
                  <Form.Item label={`Attendance for ${classOption?.label ?? 'selected class'}`} validateStatus={fieldState.error ? 'error' : ''} help={fieldState.error?.message}>
                    <Select {...attendanceField} options={attendanceOptions} />
                  </Form.Item>
                )}
              />
            )
          })
        )}
        <Controller
          name="fullName"
          control={control}
          render={({ field, fieldState }) => (
            <Form.Item label="Full name" validateStatus={fieldState.error ? 'error' : ''} help={fieldState.error?.message}>
              <Input {...field} />
            </Form.Item>
          )}
        />
        <Controller
          name="registrationNumber"
          control={control}
          render={({ field, fieldState }) => (
            <Form.Item label="Registration number" extra="Used to recognise the same person across classes." validateStatus={fieldState.error ? 'error' : ''} help={fieldState.error?.message}>
              <Input {...field} />
            </Form.Item>
          )}
        />
        <Controller
          name="phoneNumber"
          control={control}
          render={({ field, fieldState }) => (
            <Form.Item label="Phone number" validateStatus={fieldState.error ? 'error' : ''} help={fieldState.error?.message}>
              <Input {...field} />
            </Form.Item>
          )}
        />
      </Form>
    </Modal>
  )
}
