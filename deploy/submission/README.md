# FATE : CODE 과제 제출용 배포

EC2의 별도 Compose 프로젝트 `fate-code-submission`에서 최신 웹 화면을 제공하고, 같은 HTTPS 주소의 `POST /api/fortunes`만 기존 Spring Boot의 `127.0.0.1:8080`으로 전달합니다. Ollama에는 직접 연결하지 않습니다.

배포 전 EC2의 TCP 443 포트에 다른 리스너가 없는지, 사용 중인 보안 그룹이 외부 TCP 443 접속을 허용하는지 확인합니다. TCP 443은 방문자 접속과 Let's Encrypt 인증에 사용됩니다. 설정은 현재 공인 IP `54.117.57.27`을 기준으로 합니다. 공인 IP가 바뀌면 Caddyfile의 두 IP 표기와 제출 주소를 업데이트해야 합니다.

EC2의 기존 체크아웃과 분리된 폴더에서 실행합니다.

```sh
git clone --single-branch --branch new-b https://github.com/Hannah-imsocute/fortuneMission.git /home/ec2-user/project/fate-code-submission
cd /home/ec2-user/project/fate-code-submission
docker compose -f deploy/submission/compose.yaml up -d
docker compose -f deploy/submission/compose.yaml logs --tail=100 website
```

인증서 발급 후 외부에서 `https://54.117.57.27/`에 접속합니다. Caddy가 발급한 단기 공개 인증서를 볼륨에 저장하고 자동 갱신합니다.
