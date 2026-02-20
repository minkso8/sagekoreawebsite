import os

from django.contrib import admin
from django.http import FileResponse, Http404
from django.urls import path, reverse
from django.utils.html import format_html

from .models import LegacyUser, Notice, Submission


@admin.register(LegacyUser)
class LegacyUserAdmin(admin.ModelAdmin):
    list_display = ('id', 'username', 'email', 'full_name', 'school_name', 'role', 'created_at')
    search_fields = ('username', 'email', 'full_name', 'school_name')
    list_filter = ('role',)


@admin.register(Notice)
class NoticeAdmin(admin.ModelAdmin):
    list_display = ('id', 'title', 'author', 'created_at')
    search_fields = ('title', 'content')


@admin.register(Submission)
class SubmissionAdmin(admin.ModelAdmin):
    list_display = (
        'id',
        'team_name',
        'business_name',
        'representative_name',
        'contact_email',
        'user',
        'created_at',
        'business_plan_download_link',
        'application_download_link',
        'consent_download_link',
    )
    search_fields = (
        'team_name',
        'business_name',
        'school_name',
        'representative_name',
        'contact_email',
        'document_summary',
    )
    readonly_fields = (
        'business_plan_download_link',
        'application_download_link',
        'consent_download_link',
        'business_plan_file_path',
        'business_plan_original_name',
        'business_plan_mime_type',
        'file_path',
        'original_name',
        'mime_type',
        'consent_file_path',
        'consent_original_name',
        'consent_mime_type',
        'created_at',
    )

    def get_urls(self):
        custom_urls = [
            path(
                '<int:submission_id>/download/<str:file_kind>/',
                self.admin_site.admin_view(self.download_file_view),
                name='legacy_submission_download',
            ),
        ]
        return custom_urls + super().get_urls()

    def _build_download_link(self, obj, file_kind):
        if not obj or not obj.pk:
            return '-'
        url = reverse('admin:legacy_submission_download', args=[obj.pk, file_kind])
        return format_html('<a href="{}">다운로드</a>', url)

    @admin.display(description='사업계획서')
    def business_plan_download_link(self, obj):
        return self._build_download_link(obj, 'business_plan')

    @admin.display(description='참가신청서')
    def application_download_link(self, obj):
        return self._build_download_link(obj, 'application')

    @admin.display(description='참가동의서')
    def consent_download_link(self, obj):
        return self._build_download_link(obj, 'consent')

    def download_file_view(self, request, submission_id, file_kind):
        submission = self.get_object(request, submission_id)
        if submission is None:
            raise Http404('해당 제출 항목을 찾을 수 없습니다.')

        file_map = {
            'business_plan': ('business_plan_file_path', 'business_plan_original_name'),
            'application': ('file_path', 'original_name'),
            'consent': ('consent_file_path', 'consent_original_name'),
        }
        if file_kind not in file_map:
            raise Http404('지원하지 않는 파일 종류입니다.')

        path_field, name_field = file_map[file_kind]
        file_path = getattr(submission, path_field, None)
        if not file_path or not os.path.exists(file_path):
            raise Http404('파일이 존재하지 않습니다.')

        filename = getattr(submission, name_field, None) or os.path.basename(file_path)
        return FileResponse(open(file_path, 'rb'), as_attachment=True, filename=filename)
